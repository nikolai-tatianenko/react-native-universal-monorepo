//! Capabilities exposed to the webview as Tauri commands. The TypeScript side
//! (`@universal-ds/platform` → `createTauriBridge`) calls them through `invoke`.

pub mod secure;

use secure::{Capabilities, CreatedKey, SecureError, SecureStore};
use serde::Serialize;
use sha2::{Digest, Sha256};
use tauri::Manager;

#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DeviceInfo {
    pub os: String,
    pub os_version: String,
    pub model: String,
    pub engine: String,
}

fn os_name(os: &str) -> String {
    match os {
        "macos" => "macOS".into(),
        "windows" => "Windows".into(),
        "linux" => "Linux".into(),
        "ios" => "iOS".into(),
        "android" => "Android".into(),
        other => other.into(),
    }
}

/// The OS release as text (`15.6.1`, `24.04`, `10.0.26100`); empty when it cannot be detected,
/// so the Device lab shows just the OS name rather than "Unknown".
fn version_text(version: &os_info::Version) -> String {
    match version {
        os_info::Version::Unknown => String::new(),
        known => known.to_string(),
    }
}

/// SHA-256 of the UTF-8 input as lowercase hex.
pub fn sha256_hex(input: &str) -> String {
    Sha256::digest(input.as_bytes())
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

#[tauri::command]
fn device_info() -> DeviceInfo {
    DeviceInfo {
        os: os_name(std::env::consts::OS),
        os_version: version_text(os_info::get().version()),
        model: std::env::consts::ARCH.into(),
        engine: format!("Tauri {} · Rust", tauri::VERSION),
    }
}

#[tauri::command]
fn sha256(input: String) -> String {
    sha256_hex(&input)
}

/// The secure store under the app data dir. Software-backed: see `secure`.
fn secure_store(app: &tauri::AppHandle) -> Result<SecureStore, SecureError> {
    let dir = app.path().app_data_dir().map_err(|error| SecureError {
        code: "internal",
        message: error.to_string(),
    })?;
    Ok(SecureStore::new(dir.join("secure")))
}

// The `prompt` argument the webview sends to secure_sign / secure_vault_get is
// ignored: there is no biometric prompt on this runtime.

#[tauri::command]
fn secure_capabilities() -> Capabilities {
    secure::capabilities()
}

#[tauri::command]
fn secure_create_key(
    app: tauri::AppHandle,
    alias: String,
    require_biometry: bool,
) -> Result<CreatedKey, SecureError> {
    secure_store(&app)?.create_signing_key(&alias, require_biometry)
}

#[tauri::command]
fn secure_public_key(app: tauri::AppHandle, alias: String) -> Result<Option<String>, SecureError> {
    secure_store(&app)?.public_key(&alias)
}

#[tauri::command]
fn secure_sign(
    app: tauri::AppHandle,
    alias: String,
    payload: String,
) -> Result<String, SecureError> {
    secure_store(&app)?.sign(&alias, &payload)
}

#[tauri::command]
fn secure_delete_key(app: tauri::AppHandle, alias: String) -> Result<bool, SecureError> {
    secure_store(&app)?.delete_key(&alias)
}

#[tauri::command]
fn secure_vault_set(
    app: tauri::AppHandle,
    key: String,
    value: String,
    require_biometry: bool,
) -> Result<(), SecureError> {
    secure_store(&app)?.vault_set(&key, &value, require_biometry)
}

#[tauri::command]
fn secure_vault_get(app: tauri::AppHandle, key: String) -> Result<Option<String>, SecureError> {
    secure_store(&app)?.vault_get(&key)
}

#[tauri::command]
fn secure_vault_delete(app: tauri::AppHandle, key: String) -> Result<bool, SecureError> {
    secure_store(&app)?.vault_delete(&key)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            device_info,
            sha256,
            secure_capabilities,
            secure_create_key,
            secure_public_key,
            secure_sign,
            secure_delete_key,
            secure_vault_set,
            secure_vault_get,
            secure_vault_delete
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    // Same known-answer vectors as the TypeScript, C++ and WebCrypto suites.
    const VECTORS: &[(&str, &str)] = &[
        (
            "",
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        ),
        (
            "abc",
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
        ),
        (
            "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq",
            "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
        ),
        (
            "héllo wörld 👋",
            "395591396b4fe97051476ba48689cd98b5cd16e0fe66892f7f92173b9bd50c27",
        ),
    ];

    #[test]
    fn sha256_matches_shared_vectors() {
        for (input, expected) in VECTORS {
            assert_eq!(sha256_hex(input), *expected, "input {input:?}");
        }
    }

    #[test]
    fn device_info_serializes_camel_case() {
        let json = serde_json::to_string(&device_info()).expect("serializable");
        assert!(json.contains("\"osVersion\""));
        assert!(json.contains("Tauri 2"));
    }

    // Regression: osVersion used to be an empty string on every OS.
    #[test]
    fn device_info_reports_the_os_version() {
        let version = device_info().os_version;
        assert!(!version.is_empty(), "osVersion is empty");
        assert_ne!(version, "Unknown");
    }

    #[test]
    fn an_unknown_os_version_stays_empty() {
        assert_eq!(version_text(&os_info::Version::Unknown), "");
        assert_eq!(
            version_text(&os_info::Version::from_string("15.6.1")),
            "15.6.1"
        );
    }
}
