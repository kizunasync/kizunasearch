//! Reads one bounded JSON document from stdin and prints the planner response.

use std::io::{self, ErrorKind, Read, Write};
use std::process::ExitCode;

use kizunasearch_core::{MAX_INPUT_BYTES, PlanError, response_json};

const READ_ERROR_JSON: &str = r#"{"ok":false,"error":"Could not read input."}"#;

#[derive(Debug, Eq, PartialEq)]
enum ReadInputError {
    TooLarge,
    Io,
}

/// Reads at most [`MAX_INPUT_BYTES`] plus one extra byte.
///
/// The extra byte distinguishes a full document from a longer stream without
/// storing the rest of an unbounded stdin.
fn read_bounded_input(reader: &mut impl Read) -> Result<Vec<u8>, ReadInputError> {
    let mut input = Vec::new();
    let cap = MAX_INPUT_BYTES.saturating_add(1);
    if input.try_reserve_exact(cap).is_err() {
        return Err(ReadInputError::Io);
    }
    let mut chunk = [0u8; 8 * 1024];
    loop {
        if input.len() > MAX_INPUT_BYTES {
            return Err(ReadInputError::TooLarge);
        }
        let room = cap.saturating_sub(input.len());
        if room == 0 {
            return Err(ReadInputError::TooLarge);
        }
        let take = room.min(chunk.len());
        let Some(slot) = chunk.get_mut(..take) else {
            return Err(ReadInputError::Io);
        };
        match reader.read(slot) {
            Ok(0) => return Ok(input),
            Ok(read) => {
                let Some(bytes) = slot.get(..read) else {
                    return Err(ReadInputError::Io);
                };
                input.extend_from_slice(bytes);
            }
            Err(err) if err.kind() == ErrorKind::Interrupted => continue,
            Err(_) => return Err(ReadInputError::Io),
        }
    }
}

fn response_for_read(result: Result<Vec<u8>, ReadInputError>) -> (String, u8) {
    match result {
        Ok(bytes) => (response_json(&bytes), 0),
        Err(ReadInputError::TooLarge) => (PlanError::input_too_large().to_json(), 0),
        Err(ReadInputError::Io) => (READ_ERROR_JSON.to_owned(), 1),
    }
}

fn write_stdout(body: &str) -> io::Result<()> {
    let mut stdout = io::stdout().lock();
    writeln!(stdout, "{body}")?;
    stdout.flush()
}

fn main() -> ExitCode {
    let (body, code) = response_for_read(read_bounded_input(&mut io::stdin().lock()));
    match write_stdout(&body) {
        Ok(()) => ExitCode::from(code),
        Err(_) => ExitCode::from(1),
    }
}

#[cfg(test)]
mod tests {
    use std::io::{self, Cursor, ErrorKind, Read};

    use super::{READ_ERROR_JSON, ReadInputError, read_bounded_input, response_for_read};
    use kizunasearch_core::{MAX_INPUT_BYTES, response_json};

    struct Chunks<'a> {
        rest: &'a [u8],
        size: usize,
    }

    impl Read for Chunks<'_> {
        fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
            if self.rest.is_empty() || buf.is_empty() {
                return Ok(0);
            }
            let n = self.size.min(self.rest.len()).min(buf.len());
            let Some(dest) = buf.get_mut(..n) else {
                return Err(io::Error::other("destination"));
            };
            let Some(src) = self.rest.get(..n) else {
                return Err(io::Error::other("source"));
            };
            dest.copy_from_slice(src);
            self.rest = self.rest.get(n..).unwrap_or(&[]);
            Ok(n)
        }
    }

    struct InterruptThen<'a> {
        payload: &'a [u8],
        interrupted: bool,
    }

    impl Read for InterruptThen<'_> {
        fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
            if !self.interrupted {
                self.interrupted = true;
                return Err(io::Error::from(ErrorKind::Interrupted));
            }
            if self.payload.is_empty() || buf.is_empty() {
                return Ok(0);
            }
            let n = self.payload.len().min(buf.len());
            let Some(dest) = buf.get_mut(..n) else {
                return Err(io::Error::other("destination"));
            };
            let Some(src) = self.payload.get(..n) else {
                return Err(io::Error::other("source"));
            };
            dest.copy_from_slice(src);
            self.payload = self.payload.get(n..).unwrap_or(&[]);
            Ok(n)
        }
    }

    #[test]
    fn reads_exact_limit_and_rejects_one_extra_byte() {
        let full = vec![b'x'; MAX_INPUT_BYTES];
        let got = read_bounded_input(&mut Cursor::new(full.clone())).expect("full document");
        assert_eq!(got, full);
        let mut over = full;
        over.push(b'x');
        assert_eq!(
            read_bounded_input(&mut Cursor::new(over)),
            Err(ReadInputError::TooLarge)
        );
    }

    #[test]
    fn reassembles_chunks_and_retries_interruption() {
        let payload = br#"{"config":{"table":"products","key":"id","search":["name"],"types":{"name":"text"},"return":["name"],"roles":["authenticated"]}}"#;
        let mut chunks = Chunks {
            rest: payload,
            size: 3,
        };
        let got = read_bounded_input(&mut chunks).expect("chunked");
        assert_eq!(got, payload);
        let mut interrupted = InterruptThen {
            payload,
            interrupted: false,
        };
        let got = read_bounded_input(&mut interrupted).expect("interrupted");
        assert_eq!(got, payload);
    }

    #[test]
    fn maps_read_failures_to_exit_codes() {
        let (body, code) = response_for_read(Ok(b"{}".to_vec()));
        assert_eq!(code, 0);
        assert_eq!(body, response_json(b"{}"));
        let (body, code) = response_for_read(Err(ReadInputError::TooLarge));
        assert_eq!(code, 0);
        assert_eq!(body, response_json(&vec![0; MAX_INPUT_BYTES + 1]));
        let (body, code) = response_for_read(Err(ReadInputError::Io));
        assert_eq!(code, 1);
        assert_eq!(body, READ_ERROR_JSON);
    }
}
