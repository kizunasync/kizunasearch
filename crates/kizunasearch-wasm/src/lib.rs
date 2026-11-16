#![deny(unsafe_code)]
//! Byte bridge for planner validation in the browser.
//!
//! The host does not link wasm-bindgen. It pushes one UTF-8 JSON document and
//! reads the JSON response through [`reset`], [`push`], [`run`], and [`read`].
//! Call [`reset`] before each new document. [`push`] appends to the current input.
//!
//! # Allocation
//!
//! Each thread owns two fixed buffers: [`kizunasearch_core::MAX_INPUT_BYTES`]
//! of input and [`kizunasearch_core::MAX_RESPONSE_BYTES`] of output. They are
//! not grown. `run` calls the allocation-conscious core, then copies the JSON
//! into the output buffer.
//!
//! # Panics
//!
//! Export bodies do not panic on malformed input. On unwind targets, a panic
//! is caught so it cannot cross `extern "C"`, and the buffers are cleared.
//! `wasm32-unknown-unknown` aborts on panic instead.

use std::cell::RefCell;

use kizunasearch_core::{MAX_INPUT_BYTES, MAX_RESPONSE_BYTES};

const INPUT_CAP: usize = MAX_INPUT_BYTES;
const OUTPUT_CAP: usize = MAX_RESPONSE_BYTES;
const FALLBACK: &[u8] = br#"{"ok":false,"error":"Response exceeded the output bound."}"#;

const _: () = assert!(FALLBACK.len() <= OUTPUT_CAP);

struct Bridge {
    input: [u8; INPUT_CAP],
    input_len: usize,
    output: [u8; OUTPUT_CAP],
    output_len: usize,
}

impl Bridge {
    fn reset(&mut self) {
        debug_assert!(self.input_len <= self.input.len());
        debug_assert!(self.output_len <= self.output.len());
        if let Some(input) = self.input.get_mut(..self.input_len) {
            input.fill(0);
        }
        if let Some(output) = self.output.get_mut(..self.output_len) {
            output.fill(0);
        }
        self.input_len = 0;
        self.output_len = 0;
    }

    fn push(&mut self, byte: u32) -> u32 {
        let Ok(stored) = u8::try_from(byte) else {
            return 0;
        };
        if self.input_len >= self.input.len() {
            return 0;
        }
        let Some(slot) = self.input.get_mut(self.input_len) else {
            return 0;
        };
        *slot = stored;
        self.input_len = self.input_len.saturating_add(1);
        1
    }

    fn run(&mut self) -> u32 {
        self.output.fill(0);
        self.output_len = 0;
        let Some(input) = self.input.get(..self.input_len) else {
            return 0;
        };
        let json = kizunasearch_core::response_json(input);
        debug_assert!(!json.is_empty());
        self.store_output(json.as_bytes())
    }

    fn store_output(&mut self, bytes: &[u8]) -> u32 {
        let bytes = if bytes.is_empty() || bytes.len() > OUTPUT_CAP {
            FALLBACK
        } else {
            bytes
        };
        debug_assert!(bytes.len() <= OUTPUT_CAP);
        let Some(dest) = self.output.get_mut(..bytes.len()) else {
            return 0;
        };
        dest.copy_from_slice(bytes);
        self.output_len = bytes.len();
        u32::try_from(self.output_len).unwrap_or(0)
    }

    fn read(&self, index: u32) -> u32 {
        let Ok(position) = usize::try_from(index) else {
            return u32::MAX;
        };
        if position >= self.output_len {
            return u32::MAX;
        }
        match self.output.get(position) {
            Some(byte) => u32::from(*byte),
            None => u32::MAX,
        }
    }
}

thread_local! {
    static BRIDGE: RefCell<Bridge> = RefCell::new(Bridge {
        input: [0; INPUT_CAP],
        input_len: 0,
        output: [0; OUTPUT_CAP],
        output_len: 0,
    });
}

fn with_bridge<T>(body: impl FnOnce(&mut Bridge) -> T) -> Option<T> {
    let result = BRIDGE.try_with(|cell| {
        let Ok(mut bridge) = cell.try_borrow_mut() else {
            return None;
        };
        Some(body(&mut bridge))
    });
    match result {
        Ok(value) => value,
        Err(_) => None,
    }
}

#[cfg(panic = "unwind")]
fn clear_after_panic() {
    if with_bridge(Bridge::reset).is_none() {
        return;
    }
}

#[cfg(panic = "unwind")]
fn guard_u32(body: impl FnOnce() -> u32) -> u32 {
    // `AssertUnwindSafe` is a safe marker. After a panic, `RefMut` drops and
    // releases the borrow; the buffers are then zeroed so the next call does
    // not observe a torn draft. This also keeps the panic off the C ABI.
    match std::panic::catch_unwind(std::panic::AssertUnwindSafe(body)) {
        Ok(value) => value,
        Err(_) => {
            clear_after_panic();
            0
        }
    }
}

#[cfg(not(panic = "unwind"))]
fn guard_u32(body: impl FnOnce() -> u32) -> u32 {
    body()
}

#[cfg(panic = "unwind")]
fn guard_unit(body: impl FnOnce()) {
    let caught = std::panic::catch_unwind(std::panic::AssertUnwindSafe(body));
    if caught.is_err() {
        clear_after_panic();
    }
}

#[cfg(not(panic = "unwind"))]
fn guard_unit(body: impl FnOnce()) {
    body();
}

/// Clears this thread's input and output buffers.
///
/// # Safety
///
/// The host may call `reset` at any time on this thread. It takes no pointers.
///
/// SAFETY: `no_mangle` fixes the export name. The body only zeroes this
/// thread's initialized fixed-size buffers. It does not read caller memory,
/// synchronize with another thread, or return a pointer.
// The attribute is unsafe. The function body is safe Rust.
#[expect(
    unsafe_code,
    reason = "no_mangle is an unsafe attribute; the body is safe"
)]
#[unsafe(no_mangle)]
pub extern "C" fn reset() {
    guard_unit(|| {
        if with_bridge(Bridge::reset).is_none() {
            return;
        }
    });
}

/// Appends one input byte.
///
/// Returns 1 when the byte was stored. Returns 0 when `byte` is greater than
/// 255 or the input buffer already holds [`MAX_INPUT_BYTES`](kizunasearch_core::MAX_INPUT_BYTES)
/// bytes.
///
/// # Safety
///
/// The argument is a scalar. The host does not pass a pointer.
///
/// SAFETY: `no_mangle` fixes the export name. The value is range-checked
/// before it is written into this thread's input array. A full buffer or an
/// out-of-range value returns 0 and does not write.
#[expect(
    unsafe_code,
    reason = "no_mangle is an unsafe attribute; the body is safe"
)]
#[unsafe(no_mangle)]
#[must_use]
pub extern "C" fn push(byte: u32) -> u32 {
    guard_u32(|| with_bridge(|bridge| bridge.push(byte)).unwrap_or(0))
}

/// Validates the buffered input and returns the output length in bytes.
///
/// A produced response is never empty, so 0 means this call could not run.
///
/// # Safety
///
/// The host reads the output with [`read`] using the returned length. This
/// function returns no pointer.
///
/// SAFETY: `no_mangle` fixes the export name. The body reads only the filled
/// input prefix and writes only this thread's output array.
#[expect(
    unsafe_code,
    reason = "no_mangle is an unsafe attribute; the body is safe"
)]
#[unsafe(no_mangle)]
#[must_use]
pub extern "C" fn run() -> u32 {
    guard_u32(|| with_bridge(Bridge::run).unwrap_or(0))
}

/// Returns one output byte, or `u32::MAX` when `index` is outside the filled output.
///
/// # Safety
///
/// The host must treat a return value above 255 as "no byte". The argument is
/// a scalar index, not a pointer.
///
/// SAFETY: `no_mangle` fixes the export name on wasm. The host `read` symbol
/// belongs to the standard library, so this export is unmangled only for
/// `wasm32-unknown-unknown`, which does not use that runtime symbol. The index
/// is checked against the filled length before the output array is read.
#[cfg_attr(
    target_arch = "wasm32",
    expect(
        unsafe_code,
        reason = "no_mangle is an unsafe attribute; the body is safe"
    )
)]
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
#[must_use]
pub extern "C" fn read(index: u32) -> u32 {
    guard_u32(|| with_bridge(|bridge| bridge.read(index)).unwrap_or(u32::MAX))
}

#[cfg(test)]
mod tests {
    use super::{push, read, reset, run};
    use kizunasearch_core::{MAX_INPUT_BYTES, response_json};

    const SAMPLE: &str = r#"{"config":{"table":"products","key":"id","search":["name","secret"],"types":{"name":"text","secret":"text"},"return":["name"],"roles":["authenticated"]}}"#;

    fn exchange(input: &str) -> String {
        reset();
        for byte in input.bytes() {
            assert_eq!(push(u32::from(byte)), 1, "push {byte}");
        }
        read_output()
    }

    fn read_output() -> String {
        let len = run();
        assert!(len > 0, "run produced no bytes");
        let mut bytes = Vec::new();
        for index in 0..len {
            let byte = read(index);
            let Ok(byte) = u8::try_from(byte) else {
                panic!("output byte {byte} at {index}");
            };
            bytes.push(byte);
        }
        assert_eq!(read(len), u32::MAX);
        assert_eq!(read(len.saturating_add(1)), u32::MAX);
        String::from_utf8(bytes).expect("utf-8 output")
    }

    #[test]
    fn bridge_bytes_match_the_native_response() {
        let good = exchange(SAMPLE);
        assert_eq!(good, response_json(SAMPLE.as_bytes()));
        assert!(good.contains("\"highlights\":[\"name\"]"));
        let bad = SAMPLE.replace("authenticated", "postgres");
        let bad_body = exchange(&bad);
        assert_eq!(bad_body, response_json(bad.as_bytes()));
        assert_ne!(good, bad_body);
    }

    #[test]
    fn reset_isolates_the_next_document() {
        let _ = exchange(SAMPLE);
        reset();
        assert_eq!(read(0), u32::MAX);
        let empty = read_output();
        assert_eq!(empty, response_json(b""));
    }

    #[test]
    fn push_rejects_non_bytes_and_stops_at_the_input_ceiling() {
        reset();
        assert_eq!(push(256), 0);
        assert_eq!(push(u32::MAX), 0);
        assert_eq!(push(0), 1);
        reset();
        let mut body = SAMPLE.to_owned();
        while body.len() < MAX_INPUT_BYTES {
            body.push(' ');
        }
        assert_eq!(body.len(), MAX_INPUT_BYTES);
        for byte in body.bytes() {
            assert_eq!(push(u32::from(byte)), 1);
        }
        assert_eq!(push(u32::from(b' ')), 0);
        assert_eq!(read_output(), response_json(body.as_bytes()));
    }

    #[test]
    fn repeated_run_reads_the_same_bytes() {
        reset();
        for byte in SAMPLE.bytes() {
            assert_eq!(push(u32::from(byte)), 1);
        }
        let first = read_output();
        let second = read_output();
        assert_eq!(first, second);
        assert_eq!(first, response_json(SAMPLE.as_bytes()));
    }
}
