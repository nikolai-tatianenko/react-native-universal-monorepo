//! Capabilities exposed to the webview as Tauri commands. The TypeScript side
//! (`@nt-ui/platform` → `createTauriBridge`) calls them through `invoke`.

use serde::Serialize;
use sha2::{Digest, Sha256};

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
        os_version: String::new(),
        model: std::env::consts::ARCH.into(),
        engine: format!("Tauri {} · Rust", tauri::VERSION),
    }
}

#[tauri::command]
fn sha256(input: String) -> String {
    sha256_hex(&input)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![device_info, sha256])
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
}
