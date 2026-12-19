#!/bin/bash
# Build rustc and cargo using asc (AssemblyScript compiler) directly.
# Usage: ./build.sh           — release build
#        ./build.sh debug     — debug build with source maps

set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
MODE="${1:-release}"

# ── Build rustc (WASI P1 — uses wasi-shim) ───────────────────────────────
build_rustc() {
  local dir="$DIR/rustc"
  local ASC="$dir/node_modules/.bin/asc"
  if [ ! -x "$ASC" ]; then
    echo "Error: asc not found at $ASC — run 'npm install' in $dir/" >&2
    exit 1
  fi
  cd "$dir"
  mkdir -p dist
  if [ "$MODE" = "debug" ]; then
    echo "Building rustc (debug)..."
    "$ASC" assembly/index.ts \
      --stackSize 4194304 \
      --lib "./node_modules/@assemblyscript/wasi-shim/assembly" \
      --use "ASC_WASI=1" --use "abort=wasi_abort" --use "trace=wasi_trace" \
      --use "seed=wasi_seed" --use "console=wasi_console" --use "crypto=wasi_crypto" \
      --use "performance=wasi_performance" --use "process=wasi_process" --use "Date=wasi_Date" \
      --runtime stub --disableWarning 210 \
      --outFile "dist/rustc.debug.wasm" --textFile "dist/rustc.debug.wat" --sourceMap --debug
  else
    echo "Building rustc (release)..."
    "$ASC" assembly/index.ts \
      --stackSize 4194304 \
      --lib "./node_modules/@assemblyscript/wasi-shim/assembly" \
      --use "ASC_WASI=1" --use "abort=wasi_abort" --use "trace=wasi_trace" \
      --use "seed=wasi_seed" --use "console=wasi_console" --use "crypto=wasi_crypto" \
      --use "performance=wasi_performance" --use "process=wasi_process" --use "Date=wasi_Date" \
      --runtime stub --disableWarning 210 \
      --outFile "dist/rustc.wasm" --optimizeLevel 3 --shrinkLevel 0 --noAssert
  fi
}

# ── Build cargo (direct WASI P2 — no adapter) ────────────────────────────
build_cargo() {
  local dir="$DIR/cargo"
  local ASC="$dir/node_modules/.bin/asc"
  if [ ! -x "$ASC" ]; then
    echo "Error: asc not found at $ASC — run 'npm install' in $dir/" >&2
    exit 1
  fi
  cd "$dir"
  mkdir -p dist
  if [ "$MODE" = "debug" ]; then
    echo "Building cargo (debug)..."
    "$ASC" assembly/index.ts \
      --stackSize 8388608 --runtime stub --use "abort=" --disableWarning 210 \
      --outFile "dist/cargo.debug.wasm" --textFile "dist/cargo.debug.wat" --sourceMap --debug
  else
    echo "Building cargo (release)..."
    "$ASC" assembly/index.ts \
      --stackSize 8388608 --runtime stub --use "abort=" --disableWarning 210 \
      --outFile "dist/cargo.wasm" --optimizeLevel 3 --shrinkLevel 0 --noAssert
  fi
}

# ── Componentize cargo (WASIP2) ──────────────────────────────────────────
componentize_cargo() {
  if ! command -v wasm-tools &>/dev/null; then
    echo "Skipping componentization (wasm-tools not found)"
    return
  fi
  if [ "$MODE" = "debug" ]; then return; fi

  local WASM="$DIR/cargo/dist/cargo.wasm"
  echo "Renaming export run → wasi:cli/run@0.2.2#run..."
  wasm-tools print "$WASM" \
    | sed 's/(export "run" /(export "wasi:cli\/run@0.2.2#run" /' \
    | wasm-tools parse -o "$WASM"

  echo "Embedding component type..."
  wasm-tools component embed "$DIR/cargo/wit/" "$WASM" \
    --world exa:cargo/cargo \
    -o "$DIR/cargo/dist/cargo.embedded.wasm"

  echo "Creating component (no adapter, no composition)..."
  wasm-tools component new "$DIR/cargo/dist/cargo.embedded.wasm" \
    -o "$DIR/cargo/dist/cargo.component.wasm"
}

build_rustc
build_cargo
componentize_cargo

echo "Done."
