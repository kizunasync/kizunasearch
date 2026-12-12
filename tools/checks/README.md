# Local checks

Use `python3 -B tools/verify.py --self-test` to exercise the runner. After [building the local project](../../docs/site/contributing/development.md), run `python3 -B tools/verify.py Q05` from the repository root. The runner prints the directory that holds its private logs and summary.

Each manifest names a concrete set of local tests. P05 compares the native and WebAssembly core. I07 covers CLI and agent transports. W03 exercises the catalog. D04 checks the installed manual and distribution files. S01 runs the JavaScript and Python contract fixture. Q05 combines these checks and the Rust release profile.

The manifests measure the implemented portions of each job. A passing manifest does not certify an entire roadmap phase. Missing inputs, skipped tests and failed commands need investigation. Add an exact command to the runner’s allowlist before registering a new suite. Keep database fixtures, deployment and live service checks separate.
