mod core;
pub fn run() -> String {
    let config = include_str!("../config.json");
    [
        config.to_owned(),
        config.replace("\"description\"", "\"private_notes\""),
        config.replace("\"name\": 5", "\"name\": 0"),
    ]
    .iter()
    .map(|s| core::preview(s).unwrap_or_else(str::to_owned))
    .collect::<Vec<_>>()
    .join("\n")
}

#[cfg(target_arch = "wasm32")]
mod fixture {
    use std::sync::OnceLock;

    fn result() -> &'static str {
        static OUT: OnceLock<String> = OnceLock::new();
        OUT.get_or_init(super::run)
    }

    // SAFETY: Both export names belong to this standalone test module. The host only reads the immutable bytes.
    #[unsafe(no_mangle)]
    pub extern "C" fn preview_ptr() -> *const u8 {
        result().as_ptr()
    }

    // SAFETY: The fixture owns this export and the immutable backing buffer lives for the module lifetime.
    #[unsafe(no_mangle)]
    pub extern "C" fn preview_len() -> usize {
        result().len()
    }
}
