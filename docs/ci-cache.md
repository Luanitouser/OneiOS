# CI compile caches

The Linux host-test and runtime jobs restore Cargo artifacts after selecting the
Rust toolchain. The cache includes workspace crates, the machine-smoke Android
targets, and the native iKernel and GPU host build targets. Only trusted pushes
to main save these caches.

Cargo still checks its inputs and rebuilds stale crates. The test and package
commands continue to run on a cache hit. A first run is cold; compare the
Cargo step durations and cache restore time against the next applicable run.
