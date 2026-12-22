#!/bin/bash
# Rust compiler test runner
# Usage: ./test.sh [test_name]  — run a single test
#        ./test.sh              — run all tests

set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
COMPILER="$DIR/rustc/dist/rustc.wasm"
TESTS_DIR="$DIR/tests"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

pass=0
fail=0
skip=0
failures=""

run_test() {
    local name="$1"
    local src="$TESTS_DIR/$name.rs"
    local wasm="$TESTS_DIR/$name.wasm"

    if [ ! -f "$src" ]; then
        echo -e "  ${YELLOW}SKIP${NC} $name (source not found)"
        skip=$((skip + 1))
        return
    fi

    # Check if this test expects a compile error
    local expect_compile_error=false
    local expected_errors=""
    if grep -q '^// expect-compile-error' "$src"; then
        expect_compile_error=true
        expected_errors=$(grep '^// expect-compile-error: ' "$src" | sed 's|^// expect-compile-error: ||') || true
    fi

    # Compile
    compile_out=$(cd "$DIR" && wasmtime --dir . "$COMPILER" -- "tests/$name.rs" -o "tests/$name.wasm" 2>&1) || {
        if $expect_compile_error; then
            # Verify expected error messages appear in output
            if [ -n "$expected_errors" ]; then
                local missing=""
                while IFS= read -r pattern; do
                    if ! grep -Fq "$pattern" <<< "$compile_out"; then
                        missing="$missing  $pattern"
                    fi
                done <<< "$expected_errors"
                if [ -n "$missing" ]; then
                    echo -e "  ${RED}FAIL${NC} $name (missing expected errors:$missing)"
                    fail=$((fail + 1))
                    failures="$failures $name"
                    return
                fi
            fi
            echo -e "  ${GREEN}OK${NC}   $name (compile error expected)"
            pass=$((pass + 1))
            return
        fi
        echo -e "  ${RED}FAIL${NC} $name (compile error)"
        [ -n "$compile_out" ] && echo "       $compile_out"
        fail=$((fail + 1))
        failures="$failures $name"
        return
    }

    # If we expected a compile error but compilation succeeded, that's a failure
    if $expect_compile_error; then
        echo -e "  ${RED}FAIL${NC} $name (expected compile error but compiled OK)"
        fail=$((fail + 1))
        failures="$failures $name"
        return
    fi

    # Check for expected exit code (default: 0)
    local expect_exit=0
    local exit_line
    exit_line=$(grep '^// expect-exit: ' "$src" | head -1 | sed 's|^// expect-exit: ||') || true
    if [ -n "$exit_line" ]; then
        expect_exit="$exit_line"
    fi

    # Run
    local rc=0
    run_out=$(perl -e 'alarm shift; exec @ARGV' 5 wasmtime "$wasm" 2>&1) || rc=$?

    # Check exit code
    if [ "$rc" -ne "$expect_exit" ]; then
        echo -e "  ${RED}FAIL${NC} $name (exit $rc, expected $expect_exit)"
        fail=$((fail + 1))
        failures="$failures $name"
        return
    fi

    # Extract expected output from "// expect: ..." comments
    expected=$(grep '^// expect: ' "$src" | sed 's|^// expect: ||') || true
    if [ -n "$expected" ]; then
        if [ "$run_out" != "$expected" ]; then
            echo -e "  ${RED}FAIL${NC} $name (output mismatch)"
            echo "       expected:"
            echo "$expected" | head -5 | sed 's/^/         /'
            echo "       got:"
            echo "$run_out" | head -5 | sed 's/^/         /'
            fail=$((fail + 1))
            failures="$failures $name"
            return
        fi
    fi

    echo -e "  ${GREEN}OK${NC}   $name"
    pass=$((pass + 1))
}

# Build compiler first
echo "Building compiler..."
(cd "$DIR/rustc" && npm run build 2>&1 | tail -1)

echo ""
echo "Running tests..."
echo ""

if [ $# -gt 0 ]; then
    # Run specific test(s)
    for name in "$@"; do
        run_test "$name"
    done
else
    # Run all .rs files in tests/ (skip _ prefixed helper/module files)
    for src in "$TESTS_DIR"/*.rs; do
        name=$(basename "$src" .rs)
        [[ "$name" == _* ]] && continue
        run_test "$name"
    done
fi

echo ""
echo "────────────────────────────────"
echo -e "  ${GREEN}$pass passed${NC}, ${RED}$fail failed${NC}, ${YELLOW}$skip skipped${NC}"
if [ -n "$failures" ]; then
    echo -e "  ${RED}Failed:${NC}$failures"
fi
echo "────────────────────────────────"

[ $fail -eq 0 ]
