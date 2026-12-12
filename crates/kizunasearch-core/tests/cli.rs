//! The native binary prints the same JSON as the library.

use std::io::Write;
use std::process::{Command, Stdio};

use kizunasearch_core::{MAX_INPUT_BYTES, response_json};

fn run_cli(input: &[u8]) -> std::process::Output {
    // Cargo keeps the hyphen in this variable name.
    let binary =
        std::env::var("CARGO_BIN_EXE_kizunasearch-core").expect("CARGO_BIN_EXE_kizunasearch-core");
    let mut child = Command::new(binary)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("spawn kizunasearch-core");
    let mut stdin = child.stdin.take().expect("stdin");
    // Write exactly the fixture, then close stdin. The child stops at one byte
    // past the ceiling, so this fixture is not larger than that.
    stdin.write_all(input).expect("write stdin");
    drop(stdin);
    child
        .wait_with_output()
        .expect("wait for kizunasearch-core")
}

fn assert_prints(input: &[u8]) {
    let output = run_cli(input);
    assert!(
        output.status.success(),
        "status {:?} stderr {}",
        output.status,
        String::from_utf8_lossy(&output.stderr)
    );
    assert!(output.stderr.is_empty());
    let mut expected = response_json(input);
    expected.push('\n');
    assert_eq!(output.stdout, expected.as_bytes());
}

#[test]
fn prints_a_successful_plan() {
    let input = br#"{"config":{"table":"products","key":"id","search":["name"],"types":{"name":"text"},"return":["brand","name"],"roles":["anon"]}}"#;
    assert_prints(input);
}

#[test]
fn prints_validation_failures_on_stdout() {
    assert_prints(b"{}");
    assert_prints(b"{");
    let mut over = vec![b' '; MAX_INPUT_BYTES + 1];
    assert_prints(&over);
    over.pop();
    assert_eq!(over.len(), MAX_INPUT_BYTES);
}

#[test]
fn repeated_documents_do_not_share_state() {
    assert_prints(br#"{"config":{"table":"products","key":"id","search":["name"],"types":{"name":"varchar"},"return":[],"roles":["authenticated"]}}"#);
    assert_prints(br#"{"config":{"table":"products","key":"id","search":["name"],"types":{"name":"text"},"return":["name"],"roles":["authenticated"]},"previous":{"table":"products","key":"id","search":["name"],"types":{"name":"text"},"return":["name"],"roles":["authenticated"]}}"#);
}
