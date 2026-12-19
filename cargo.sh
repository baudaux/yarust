#!/bin/bash
# cargo.sh — Wrapper script for cargo-wasm.
# Handles HTTP fetching (via WASIP2 component or curl fallback)
# and delegates compilation commands to cargo.wasm.
#
# Usage:
#   ./cargo.sh build [--release]
#   ./cargo.sh run [--release]
#   ./cargo.sh new <name>
#   ./cargo.sh add <name> [--version <ver>]
#   ./cargo.sh fetch
#   ./cargo.sh version

set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
CARGO_WASM="$DIR/cargo/dist/cargo.wasm"
CARGO_COMPONENT="$DIR/cargo/dist/cargo.component.wasm"
REGISTRY_URL="${CARGO_REGISTRY:-https://crates.io/api/v1}"
REGISTRY_DIR=".cargo-wasm/registry"

# ── Detect project directory ─────────────────────────────────────────────
PROJECT_DIR="$(pwd)"

# ── Run cargo.wasm ───────────────────────────────────────────────────────
run_cargo() {
  if [ ! -f "$CARGO_WASM" ]; then
    echo "error: cargo.wasm not found. Run 'bash build.sh' first." >&2
    exit 1
  fi
  wasmtime --dir "$PROJECT_DIR" "$CARGO_WASM" "$@"
}

# ── Fetch a single crate from registry ───────────────────────────────────
fetch_crate() {
  local name="$1"
  local version="$2"
  local dest="$PROJECT_DIR/$REGISTRY_DIR/$name-$version"

  if [ -f "$dest/src/lib.rs" ]; then
    echo "    Already cached: $name v$version"
    return 0
  fi

  echo "  Downloading $name v$version ..."

  # Try WASIP2 component with wasi:http first
  if [ -f "$CARGO_COMPONENT" ] && wasmtime --wasi http 2>&1 | grep -q ""; then
    # Future: use the componentized cargo with native HTTP
    :
  fi

  # Fallback: use curl
  local url="$REGISTRY_URL/crates/$name/$version/download"
  local tmpfile=$(mktemp)

  if curl -sL -o "$tmpfile" "$url" 2>/dev/null; then
    mkdir -p "$dest/src"
    # Try to extract as tar.gz
    if tar xzf "$tmpfile" -C "$dest" 2>/dev/null; then
      # Some registries put files in a subdirectory
      if [ ! -f "$dest/src/lib.rs" ] && [ -d "$dest/$name-$version" ]; then
        mv "$dest/$name-$version"/* "$dest/" 2>/dev/null || true
        rmdir "$dest/$name-$version" 2>/dev/null || true
      fi
      echo "       Fetched $name v$version"
    else
      # Maybe it's a plain .rs file
      cp "$tmpfile" "$dest/src/lib.rs"
      echo "       Fetched $name v$version (single file)"
    fi
  else
    echo "  error: could not download $name v$version from $url" >&2
    echo "  hint: set CARGO_REGISTRY to your registry URL" >&2
  fi

  rm -f "$tmpfile"
}

# ── Handle fetch command ─────────────────────────────────────────────────
do_fetch() {
  # Ask cargo.wasm which deps need fetching
  local output
  output=$(run_cargo fetch 2>&1) || true

  # Parse FETCH: lines
  local fetched=0
  while IFS= read -r line; do
    if [[ "$line" == FETCH:* ]]; then
      local rest="${line#FETCH:}"
      local name="${rest%%:*}"
      local version="${rest#*:}"
      if [ -n "$name" ]; then
        fetch_crate "$name" "$version"
        fetched=1
      fi
    else
      echo "$line"
    fi
  done <<< "$output"

  if [ "$fetched" -eq 0 ]; then
    echo "    All dependencies are already cached"
  fi
}

# ── Main dispatch ────────────────────────────────────────────────────────
case "${1:-help}" in
  fetch)
    do_fetch
    ;;
  build|run)
    # Auto-fetch deps before build/run
    if [ -f "$PROJECT_DIR/Cargo.toml" ]; then
      do_fetch 2>/dev/null || true
    fi
    run_cargo "$@"
    ;;
  *)
    run_cargo "$@"
    ;;
esac
