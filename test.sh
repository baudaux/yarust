#!/bin/bash
# Rust compiler test runner
# Usage: ./test.sh [test_name]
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

    # Detect official Rust test directives
    local mode=""
    local error_patterns=""

    # mode=$(sed -n 's|^//@ \(run-pass\|check-fail\|run-fail\|build-pass\|build-fail\).*|\1|p' "$src" | head -1) || true
    mode=$(awk '
    /^\/\/@ (run-pass|check-fail|run-fail|build-pass|build-fail)([[:space:]]|$)/ {
        print $2
        exit
    }
' "$src")

    error_patterns=$(grep '^//@ error-pattern: ' "$src" | sed 's|^//@ error-pattern: ||') || true

    # Legacy format fallback
    local expect_compile_error=false
    local expected_errors=""

    if [ -z "$mode" ]; then
        if grep -q '^// expect-compile-error' "$src"; then
            expect_compile_error=true
            expected_errors=$(grep '^// expect-compile-error: ' "$src" | sed 's|^// expect-compile-error: ||') || true
            mode="check-fail"
        elif grep -q '^// expect: \|^// expect-exit: ' "$src"; then
            mode="run-pass"
        fi
    fi

    # Compile-fail modes
    if [[ "$mode" == "check-fail" || "$mode" == "build-fail" ]]; then
        expect_compile_error=true
        expected_errors="$error_patterns"
    fi

    # Compile
    local compile_rc=0
    local compile_out=""

    compile_out=$(cd "$DIR" && wasmtime --dir . "$COMPILER" -- "tests/$name.rs" -o "tests/$name.wasm" 2>&1) || compile_rc=$?

    if [ "$compile_rc" -ne 0 ]; then
        if $expect_compile_error; then
            # Verify expected error messages
            if [ -n "$expected_errors" ]; then
                local missing=""

                while IFS= read -r pattern; do
                    [ -z "$pattern" ] && continue

                    if ! grep -Fq "$pattern" <<< "$compile_out"; then
                        missing="$missing  $pattern"
                    fi
                done <<< "$expected_errors"

                if [ -n "$missing" ]; then
                    echo -e "  ${RED}FAIL${NC} $name (missing expected errors:$missing)"
                    echo "$compile_out"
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
        [ -n "$compile_out" ] && echo "$compile_out"
        fail=$((fail + 1))
        failures="$failures $name"
        return
    fi
    
    # Compilation succeeded but failure was expected
    if $expect_compile_error; then
        echo -e "  ${RED}FAIL${NC} $name (expected compile error but compiled OK)"
        fail=$((fail + 1))
        failures="$failures $name"
        return
    fi

    # build-pass: compilation only
    if [[ "$mode" == "build-pass" ]]; then
        echo -e "  ${GREEN}OK${NC}   $name (build-pass)"
        pass=$((pass + 1))
        return
    fi

    # Expected exit code
    local expect_exit=0
    local exit_line=""

    exit_line=$(grep '^// expect-exit: ' "$src" | head -1 | sed 's|^// expect-exit: ||') || true

    if [ -n "$exit_line" ]; then
        expect_exit="$exit_line"
    fi

    # Run with 5-second timeout (Perl is available on macOS and Linux)
    local rc=0
    local run_out=""

    run_out=$(perl -e 'alarm shift; exec @ARGV' 5 wasmtime "$wasm" 2>&1) || rc=$?

    # Check exit code
    if [[ "$mode" == "run-fail" ]]; then
        if [ "$rc" -eq 0 ]; then
            echo -e "  ${RED}FAIL${NC} $name (expected runtime failure)"
            fail=$((fail + 1))
            failures="$failures $name"
            return
        fi
    else
        if [ "$rc" -ne "$expect_exit" ]; then
            echo -e "  ${RED}FAIL${NC} $name (exit $rc, expected $expect_exit)"
            fail=$((fail + 1))
            failures="$failures $name"
            return
        fi
    fi

    # Check expected output
    local expected=""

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
(cd "$DIR/rustc" && npm run build)

echo ""
echo "Running tests..."
echo ""

if [ $# -gt 0 ]; then
    for name in "$@"; do
        run_test "$name"
    done
else
    for src in "$TESTS_DIR"/*.rs; do
        [ -f "$src" ] || continue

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

[ "$fail" -eq 0 ]
