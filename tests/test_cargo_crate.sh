#!/usr/bin/env bash
# test_cargo_crate.sh — Test cargo with a public crate (fetch + extract + build).
# Tests the full pipeline: HTTP download, gzip decompression, tar extraction,
# dependency resolution, compilation, and execution.

set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)"
export PATH="$HOME/.wasmtime/bin:$PATH"
CARGO_WASM="$DIR/cargo/dist/cargo.component.wasm"

PASS=0
FAIL=0

pass() { echo "  ✓ $1"; PASS=$((PASS+1)); }
fail() { echo "  ✗ $1"; FAIL=$((FAIL+1)); }

# ── 1. Test real crate fetch + extract from crates.io ────────────────────────
echo "=== Test 1: Fetch real crate from crates.io ==="
rm -rf /tmp/cargo_test_fetch
mkdir -p /tmp/cargo_test_fetch/src
cat > /tmp/cargo_test_fetch/Cargo.toml <<'EOF'
[package]
name = "fetchtest"
version = "0.1.0"

[dependencies]
tiny-keccak = "1.5.0"
EOF
echo 'fn main() { println!("ok"); }' > /tmp/cargo_test_fetch/src/main.rs

if wasmtime --wasi http --dir /tmp/cargo_test_fetch "$CARGO_WASM" fetch 2>&1; then
  if [ -f /tmp/cargo_test_fetch/.cargo-wasm/registry/tiny-keccak-1.5.0/src/lib.rs ]; then
    pass "Fetched and extracted tiny-keccak from crates.io"
  else
    fail "Fetch succeeded but src/lib.rs not found"
  fi
else
  fail "Fetch from crates.io failed"
fi

# ── 2. Test build with a registry dependency (synthetic crate) ───────────────
echo ""
echo "=== Test 2: Build with registry dependency ==="
rm -rf /tmp/cargo_test_registry
mkdir -p /tmp/cargo_test_registry/src

# Create the project
cat > /tmp/cargo_test_registry/Cargo.toml <<'EOF'
[package]
name = "regtest"
version = "0.1.0"

[dependencies]
mathlib = "0.1.0"
EOF

cat > /tmp/cargo_test_registry/src/main.rs <<'EOF'
mod mathlib;

fn main() {
    let sum = mathlib::add(10, 20);
    let product = mathlib::mul(3, 7);
    println!("{}", sum);
    println!("{}", product);
}
EOF

# Manually populate the registry cache (simulating a fetched crate)
REGDIR="/tmp/cargo_test_registry/.cargo-wasm/registry/mathlib-0.1.0"
mkdir -p "$REGDIR/src"
cat > "$REGDIR/src/lib.rs" <<'EOF'
pub fn add(a: i32, b: i32) -> i32 {
    a + b
}

pub fn mul(a: i32, b: i32) -> i32 {
    a * b
}
EOF

mkdir -p /tmp/cargo_test_registry/target/debug

OUTPUT=$(wasmtime --wasi http --dir /tmp/cargo_test_registry "$CARGO_WASM" build 2>&1)
echo "$OUTPUT"
if echo "$OUTPUT" | grep -q "Finished"; then
  pass "Built project with registry dependency"
else
  fail "Build with registry dependency failed"
fi

RUN_OUTPUT=$(wasmtime /tmp/cargo_test_registry/target/debug/regtest.wasm 2>&1)
echo "  output: $RUN_OUTPUT"
if echo "$RUN_OUTPUT" | grep -q "30" && echo "$RUN_OUTPUT" | grep -q "21"; then
  pass "Registry dependency output correct (30, 21)"
else
  fail "Registry dependency output incorrect: $RUN_OUTPUT"
fi

# ── 3. Test build with a registry-cached dependency ──────────────────────────
echo ""
echo "=== Test 3: Build with pre-cached registry dependency ==="
rm -rf /tmp/cargo_test_tgz
mkdir -p /tmp/cargo_test_tgz/src

cat > /tmp/cargo_test_tgz/Cargo.toml <<'EOF'
[package]
name = "tgztest"
version = "0.1.0"

[dependencies]
simplelib = "0.2.0"
EOF

cat > /tmp/cargo_test_tgz/src/main.rs <<'EOF'
mod simplelib;

fn main() {
    let x = simplelib::square(7);
    println!("{}", x);
}
EOF

# Populate the registry cache (simulating an extracted .crate)
REGDIR2="/tmp/cargo_test_tgz/.cargo-wasm/registry/simplelib-0.2.0"
mkdir -p "$REGDIR2/src"
cat > "$REGDIR2/src/lib.rs" <<'EOF'
pub fn square(n: i32) -> i32 {
    n * n
}
EOF

mkdir -p /tmp/cargo_test_tgz/target/debug
OUTPUT=$(wasmtime --wasi http --dir /tmp/cargo_test_tgz "$CARGO_WASM" build 2>&1)
echo "$OUTPUT"
if echo "$OUTPUT" | grep -q "Finished"; then
  pass "Built with simplelib dependency"
else
  fail "Build with simplelib failed"
fi

RUN_OUTPUT=$(wasmtime /tmp/cargo_test_tgz/target/debug/tgztest.wasm 2>&1)
echo "  output: $RUN_OUTPUT"
if echo "$RUN_OUTPUT" | grep -q "49"; then
  pass "simplelib::square(7) = 49 correct"
else
  fail "simplelib output incorrect: $RUN_OUTPUT"
fi

# ── 4. Test path dependency build + run ──────────────────────────────────────
echo ""
echo "=== Test 4: Path dependency build + run ==="
rm -rf /tmp/cargo_test_path
mkdir -p /tmp/cargo_test_path/src /tmp/cargo_test_path/mylib/src

cat > /tmp/cargo_test_path/Cargo.toml <<'EOF'
[package]
name = "pathtest"
version = "0.1.0"

[dependencies]
mylib = { path = "mylib" }
EOF

cat > /tmp/cargo_test_path/src/main.rs <<'EOF'
mod mylib;

fn main() {
    let a = mylib::double(21);
    println!("{}", a);
}
EOF

cat > /tmp/cargo_test_path/mylib/src/lib.rs <<'EOF'
pub fn double(n: i32) -> i32 {
    n + n
}
EOF

mkdir -p /tmp/cargo_test_path/target/debug
OUTPUT=$(wasmtime --wasi http --dir /tmp/cargo_test_path "$CARGO_WASM" build 2>&1)
echo "$OUTPUT"
if echo "$OUTPUT" | grep -q "Finished"; then
  pass "Built with path dependency"
else
  fail "Path dependency build failed"
fi

RUN_OUTPUT=$(wasmtime /tmp/cargo_test_path/target/debug/pathtest.wasm 2>&1)
echo "  output: $RUN_OUTPUT"
if echo "$RUN_OUTPUT" | grep -q "42"; then
  pass "mylib::double(21) = 42 correct"
else
  fail "Path dependency output incorrect: $RUN_OUTPUT"
fi

# ── Summary ──────────────────────────────────────────────────────────────────
echo ""
echo "════════════════════════════════"
echo "  $PASS passed, $FAIL failed"
echo "════════════════════════════════"
[ $FAIL -eq 0 ] || exit 1
