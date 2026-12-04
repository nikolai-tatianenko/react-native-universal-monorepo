//! The `@universal-ds/native-secure` contract (packages/native/secure/CONTRACT.md)
//! for Tauri: ECDSA P-256 / SHA-256 signing keys and a small-secret vault.
//!
//! Honesty first: this is a **software-backed** store. Private keys and vault
//! values are sealed with AES-256-GCM under a random master key that lives in
//! a file next to them (`<app data>/secure/master.key`, mode 0600 on Unix).
//! That protects against casually copied data files that lack the master key,
//! not against malware running as the same user. Hence `hardwareBacked` is
//! always false, and there is no biometry (`requireBiometry` rejects
//! `biometry_unavailable` rather than storing an unprotected item).
//!
//! Layout under the store directory:
//! - `master.key`: 32 random bytes
//! - `keys/<alias>.key`: 65-byte public point ‖ sealed 32-byte private scalar
//! - `vault/<key>.bin`: sealed UTF-8 value
//!
//! Sealed = 12-byte nonce ‖ AES-256-GCM ciphertext+tag, with the item's kind
//! and name as associated data, so a file renamed to another item fails to open.

use std::fs::{self, OpenOptions};
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};

use aes_gcm::aead::{Aead, AeadCore, KeyInit, OsRng, Payload};
use aes_gcm::{Aes256Gcm, Key, Nonce};
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use p256::ecdsa::signature::{Signer, Verifier};
use p256::ecdsa::{Signature, SigningKey, VerifyingKey};
use serde::Serialize;

const POINT_LEN: usize = 65;
const SIGNATURE_LEN: usize = 64;
const SCALAR_LEN: usize = 32;
const NONCE_LEN: usize = 12;
const TAG_LEN: usize = 16;
const MASTER_KEY_LEN: usize = 32;

/// A contract error; Tauri serializes it as `{ code, message }` for the webview.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct SecureError {
    /// One of the CONTRACT.md §3 codes.
    pub code: &'static str,
    pub message: String,
}

impl SecureError {
    fn new(code: &'static str, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
        }
    }

    fn internal(message: impl Into<String>) -> Self {
        Self::new("internal", message)
    }

    fn no_biometry() -> Self {
        Self::new("biometry_unavailable", "Tauri offers no biometry here.")
    }
}

impl From<std::io::Error> for SecureError {
    fn from(error: std::io::Error) -> Self {
        Self::internal(error.to_string())
    }
}

/// Result of every store operation.
pub type SecureResult<T> = Result<T, SecureError>;

/// What `getCapabilities` reports on Tauri.
#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Capabilities {
    pub platform: &'static str,
    pub hardware_backed: bool,
    pub biometry: &'static str,
}

/// A freshly created signing key (the contract's `SigningKey`).
#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CreatedKey {
    pub alias: String,
    /// base64url (no padding) X9.62 uncompressed point.
    pub public_key: String,
    pub hardware_backed: bool,
}

/// Capabilities of this runtime: software keys, no biometry.
pub fn capabilities() -> Capabilities {
    Capabilities {
        platform: "tauri",
        hardware_backed: false,
        biometry: "none",
    }
}

/// Contract names: 1-128 characters of `[A-Za-z0-9._-]`. Also keeps paths inside the store.
fn check_name(kind: &str, name: &str) -> SecureResult<()> {
    let valid = (1..=128).contains(&name.len())
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'-'));
    if valid {
        Ok(())
    } else {
        Err(SecureError::internal(format!("Invalid {kind} {name:?}.")))
    }
}

/// Verifies a contract signature: strict base64url, 65-byte point, 64-byte r‖s.
/// High-S signatures are valid (no platform normalizes S). Never panics.
pub fn verify(public_key: &str, payload: &str, signature: &str) -> bool {
    let (Ok(point), Ok(sig)) = (
        URL_SAFE_NO_PAD.decode(public_key),
        URL_SAFE_NO_PAD.decode(signature),
    ) else {
        return false;
    };
    if point.len() != POINT_LEN || point[0] != 0x04 || sig.len() != SIGNATURE_LEN {
        return false;
    }
    let (Ok(key), Ok(sig)) = (
        VerifyingKey::from_sec1_bytes(&point),
        Signature::from_slice(&sig),
    ) else {
        return false;
    };
    key.verify(payload.as_bytes(), &sig).is_ok()
}

/// Writes `bytes` to a new file, failing with `AlreadyExists` if it exists.
fn create_new(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let mut options = OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    let mut file = options.open(path)?;
    file.write_all(bytes)?;
    file.sync_all()
}

/// Reads a file, mapping "does not exist" to `None`.
fn read_optional(path: &Path) -> SecureResult<Option<Vec<u8>>> {
    match fs::read(path) {
        Ok(bytes) => Ok(Some(bytes)),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error.into()),
    }
}

/// Removes a file; `false` when there was none.
fn remove(path: &Path) -> SecureResult<bool> {
    match fs::remove_file(path) {
        Ok(()) => Ok(true),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(false),
        Err(error) => Err(error.into()),
    }
}

/// File-backed store rooted at one directory (the app data dir in the app).
pub struct SecureStore {
    dir: PathBuf,
}

impl SecureStore {
    pub fn new(dir: impl Into<PathBuf>) -> Self {
        Self { dir: dir.into() }
    }

    fn key_path(&self, alias: &str) -> PathBuf {
        self.dir.join("keys").join(format!("{alias}.key"))
    }

    fn vault_path(&self, key: &str) -> PathBuf {
        self.dir.join("vault").join(format!("{key}.bin"))
    }

    /// Loads the master key, creating it on first use.
    fn cipher(&self) -> SecureResult<Aes256Gcm> {
        fs::create_dir_all(&self.dir)?;
        let path = self.dir.join("master.key");
        let fresh = Aes256Gcm::generate_key(OsRng);
        match create_new(&path, &fresh) {
            Ok(()) => return Ok(Aes256Gcm::new(&fresh)),
            Err(error) if error.kind() == ErrorKind::AlreadyExists => {}
            Err(error) => return Err(error.into()),
        }
        let bytes = fs::read(&path)?;
        if bytes.len() != MASTER_KEY_LEN {
            return Err(SecureError::internal("The master key file is corrupt."));
        }
        Ok(Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(&bytes)))
    }

    fn seal(&self, aad: &str, plain: &[u8]) -> SecureResult<Vec<u8>> {
        let nonce = Aes256Gcm::generate_nonce(&mut OsRng);
        let sealed = self
            .cipher()?
            .encrypt(
                &nonce,
                Payload {
                    msg: plain,
                    aad: aad.as_bytes(),
                },
            )
            .map_err(|_| SecureError::internal("Encryption failed."))?;
        Ok([nonce.as_slice(), &sealed].concat())
    }

    fn open(&self, aad: &str, sealed: &[u8]) -> SecureResult<Vec<u8>> {
        if sealed.len() < NONCE_LEN + TAG_LEN {
            return Err(SecureError::internal("Sealed data is truncated."));
        }
        let (nonce, body) = sealed.split_at(NONCE_LEN);
        self.cipher()?
            .decrypt(
                Nonce::from_slice(nonce),
                Payload {
                    msg: body,
                    aad: aad.as_bytes(),
                },
            )
            .map_err(|_| SecureError::internal("Stored data cannot be decrypted."))
    }

    /// Generates a P-256 key; never overwrites an existing alias.
    pub fn create_signing_key(
        &self,
        alias: &str,
        require_biometry: bool,
    ) -> SecureResult<CreatedKey> {
        check_name("alias", alias)?;
        if require_biometry {
            return Err(SecureError::no_biometry());
        }
        let key = SigningKey::random(&mut OsRng);
        let point = key.verifying_key().to_encoded_point(false);
        let sealed = self.seal(&format!("key:{alias}"), &key.to_bytes())?;
        fs::create_dir_all(self.dir.join("keys"))?;
        match create_new(&self.key_path(alias), &[point.as_bytes(), &sealed].concat()) {
            Ok(()) => Ok(CreatedKey {
                alias: alias.into(),
                public_key: URL_SAFE_NO_PAD.encode(point.as_bytes()),
                hardware_backed: false,
            }),
            Err(error) if error.kind() == ErrorKind::AlreadyExists => Err(SecureError::new(
                "key_exists",
                format!("Key {alias:?} already exists."),
            )),
            Err(error) => Err(error.into()),
        }
    }

    /// Reads `keys/<alias>.key` and splits it into (point, sealed scalar).
    fn read_key(&self, alias: &str) -> SecureResult<Option<(Vec<u8>, Vec<u8>)>> {
        check_name("alias", alias)?;
        let Some(mut bytes) = read_optional(&self.key_path(alias))? else {
            return Ok(None);
        };
        if bytes.len() != POINT_LEN + NONCE_LEN + SCALAR_LEN + TAG_LEN {
            return Err(SecureError::internal(format!("Key {alias:?} is corrupt.")));
        }
        let sealed = bytes.split_off(POINT_LEN);
        Ok(Some((bytes, sealed)))
    }

    /// The contract public key of `alias`, or `None`.
    pub fn public_key(&self, alias: &str) -> SecureResult<Option<String>> {
        Ok(self
            .read_key(alias)?
            .map(|(point, _)| URL_SAFE_NO_PAD.encode(point)))
    }

    /// Signs the UTF-8 bytes of `payload`; returns base64url raw r‖s.
    pub fn sign(&self, alias: &str, payload: &str) -> SecureResult<String> {
        let Some((_, sealed)) = self.read_key(alias)? else {
            return Err(SecureError::new("not_found", format!("No key {alias:?}.")));
        };
        let scalar = self.open(&format!("key:{alias}"), &sealed)?;
        let key = SigningKey::from_slice(&scalar)
            .map_err(|_| SecureError::internal(format!("Key {alias:?} is corrupt.")))?;
        let signature: Signature = key.sign(payload.as_bytes());
        Ok(URL_SAFE_NO_PAD.encode(signature.to_bytes()))
    }

    /// Deletes `alias`; `false` when there was no such key.
    pub fn delete_key(&self, alias: &str) -> SecureResult<bool> {
        check_name("alias", alias)?;
        remove(&self.key_path(alias))
    }

    /// Stores or replaces a vault value.
    pub fn vault_set(&self, key: &str, value: &str, require_biometry: bool) -> SecureResult<()> {
        check_name("key", key)?;
        if require_biometry {
            return Err(SecureError::no_biometry());
        }
        let sealed = self.seal(&format!("vault:{key}"), value.as_bytes())?;
        fs::create_dir_all(self.dir.join("vault"))?;
        // Write then rename, so a crash never leaves a half-written value.
        let path = self.vault_path(key);
        let temp = path.with_extension("tmp");
        let _ = fs::remove_file(&temp);
        create_new(&temp, &sealed)?;
        fs::rename(&temp, &path)?;
        Ok(())
    }

    /// The stored value, or `None`.
    pub fn vault_get(&self, key: &str) -> SecureResult<Option<String>> {
        check_name("key", key)?;
        let Some(sealed) = read_optional(&self.vault_path(key))? else {
            return Ok(None);
        };
        let plain = self.open(&format!("vault:{key}"), &sealed)?;
        String::from_utf8(plain)
            .map(Some)
            .map_err(|_| SecureError::internal("Stored value is not UTF-8."))
    }

    /// Removes a vault value; `false` when there was none.
    pub fn vault_delete(&self, key: &str) -> SecureResult<bool> {
        check_name("key", key)?;
        remove(&self.vault_path(key))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    const VECTORS_JSON: &str =
        include_str!("../../../../../packages/native/secure/test/vectors.json");
    const PAYLOADS: &[&str] = &["universal-ds: hello", "", "Привет, 世界 👋 — café"];

    /// A store in a fresh temp directory, removed on drop.
    struct TempStore {
        store: SecureStore,
        dir: PathBuf,
    }

    impl TempStore {
        fn new() -> Self {
            static NEXT: AtomicUsize = AtomicUsize::new(0);
            let dir = std::env::temp_dir().join(format!(
                "uds-secure-{}-{}",
                std::process::id(),
                NEXT.fetch_add(1, Ordering::Relaxed)
            ));
            let _ = fs::remove_dir_all(&dir);
            Self {
                store: SecureStore::new(&dir),
                dir,
            }
        }
    }

    impl Drop for TempStore {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.dir);
        }
    }

    fn code<T: std::fmt::Debug>(result: SecureResult<T>) -> &'static str {
        result.expect_err("expected an error").code
    }

    #[test]
    fn verifies_every_shared_vector_with_the_expected_result() {
        let file: serde_json::Value = serde_json::from_str(VECTORS_JSON).expect("valid JSON");
        let vectors = file["vectors"].as_array().expect("vectors array");
        assert!(vectors.len() > 10);
        for v in vectors {
            let field = |name: &str| v[name].as_str().expect("string field");
            let expected = v["valid"].as_bool().expect("valid flag");
            assert_eq!(
                verify(field("publicKey"), field("payload"), field("signature")),
                expected,
                "vector {:?}",
                field("name")
            );
        }
    }

    #[test]
    fn sign_verify_round_trip() {
        let temp = TempStore::new();
        let key = temp.store.create_signing_key("device", false).unwrap();
        assert!(!key.hardware_backed);
        assert_eq!(key.public_key.len(), 87);
        assert_eq!(
            temp.store.public_key("device").unwrap().as_deref(),
            Some(key.public_key.as_str())
        );
        for payload in PAYLOADS {
            let signature = temp.store.sign("device", payload).unwrap();
            assert_eq!(signature.len(), 86);
            assert_eq!(URL_SAFE_NO_PAD.decode(&signature).unwrap().len(), 64);
            assert!(verify(&key.public_key, payload, &signature), "{payload:?}");
            assert!(!verify(&key.public_key, &format!("{payload}!"), &signature));
        }
    }

    #[test]
    fn keys_and_values_survive_a_restart() {
        let temp = TempStore::new();
        let key = temp.store.create_signing_key("k", false).unwrap();
        temp.store.vault_set("session", "secret", false).unwrap();

        let reopened = SecureStore::new(&temp.dir);
        assert_eq!(
            reopened.public_key("k").unwrap(),
            Some(key.public_key.clone())
        );
        assert_eq!(
            reopened.vault_get("session").unwrap().as_deref(),
            Some("secret")
        );
        let signature = reopened.sign("k", "restart").unwrap();
        assert!(verify(&key.public_key, "restart", &signature));
    }

    #[test]
    fn never_overwrites_a_key_and_reports_missing_ones() {
        let temp = TempStore::new();
        let key = temp.store.create_signing_key("dup", false).unwrap();
        assert_eq!(
            code(temp.store.create_signing_key("dup", false)),
            "key_exists"
        );
        assert_eq!(temp.store.public_key("dup").unwrap(), Some(key.public_key));
        assert_eq!(code(temp.store.sign("missing", "x")), "not_found");
        assert_eq!(temp.store.public_key("missing").unwrap(), None);
        assert!(temp.store.delete_key("dup").unwrap());
        assert!(!temp.store.delete_key("dup").unwrap());
    }

    #[test]
    fn stores_replaces_and_deletes_vault_values() {
        let temp = TempStore::new();
        assert_eq!(temp.store.vault_get("t").unwrap(), None);
        temp.store.vault_set("t", "one 🔑", false).unwrap();
        assert_eq!(
            temp.store.vault_get("t").unwrap().as_deref(),
            Some("one 🔑")
        );
        temp.store.vault_set("t", "", false).unwrap();
        assert_eq!(temp.store.vault_get("t").unwrap().as_deref(), Some(""));
        assert!(temp.store.vault_delete("t").unwrap());
        assert!(!temp.store.vault_delete("t").unwrap());
    }

    #[test]
    fn require_biometry_is_rejected_and_nothing_is_stored() {
        let temp = TempStore::new();
        assert_eq!(
            code(temp.store.create_signing_key("bio", true)),
            "biometry_unavailable"
        );
        assert_eq!(
            code(temp.store.vault_set("bio", "x", true)),
            "biometry_unavailable"
        );
        assert_eq!(temp.store.public_key("bio").unwrap(), None);
        assert_eq!(temp.store.vault_get("bio").unwrap(), None);
    }

    #[test]
    fn biometry_is_checked_before_key_exists() {
        let temp = TempStore::new();
        temp.store.create_signing_key("dup", false).unwrap();
        assert_eq!(
            code(temp.store.create_signing_key("dup", true)),
            "biometry_unavailable"
        );
    }

    #[test]
    fn nothing_is_written_in_plain_text_and_items_cannot_be_swapped() {
        let temp = TempStore::new();
        temp.store.vault_set("a", "plain secret", false).unwrap();
        let sealed = fs::read(temp.dir.join("vault/a.bin")).unwrap();
        assert!(!String::from_utf8_lossy(&sealed).contains("plain secret"));

        fs::write(temp.dir.join("vault/b.bin"), &sealed).unwrap();
        assert_eq!(code(temp.store.vault_get("b")), "internal");
    }

    #[test]
    fn rejects_names_outside_the_contract() {
        let temp = TempStore::new();
        for name in ["", "../escape", "a/b", "a b", &"x".repeat(129)] {
            assert_eq!(code(temp.store.create_signing_key(name, false)), "internal");
            assert_eq!(code(temp.store.vault_set(name, "v", false)), "internal");
        }
        assert!(!temp.dir.join("keys").exists());
    }

    #[test]
    fn capabilities_are_honest_and_serialize_camel_case() {
        let json = serde_json::to_string(&capabilities()).unwrap();
        assert_eq!(
            json,
            r#"{"platform":"tauri","hardwareBacked":false,"biometry":"none"}"#
        );
        // The exact JSON packages/platform/src/secure.test.ts feeds the Tauri bridge.
        let created = CreatedKey {
            alias: "k".into(),
            public_key: "BPub".into(),
            hardware_backed: false,
        };
        assert_eq!(
            serde_json::to_string(&created).unwrap(),
            r#"{"alias":"k","publicKey":"BPub","hardwareBacked":false}"#
        );
        let error = serde_json::to_string(&SecureError::no_biometry()).unwrap();
        assert!(error.starts_with(r#"{"code":"biometry_unavailable","message":"#));
    }
}
