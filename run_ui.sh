
#!/bin/bash
# Rust tests/ui runner using rustc.wasm + Wasmtime
#
# Usage:
#   bash run_ui.sh
#   bash run_ui.sh tests/ui/structs
#
# Environment:
#   RUSTC=./rustc.wasm
#   WASMTIME=wasmtime

RUSTC="${RUSTC:-rustc/dist/rustc.wasm}"
WASMTIME="${WASMTIME:-wasmtime}"
UI_DIR="${1:-tests/ui}"
OUT="official/ui-results"

mkdir -p "$OUT"
SUMMARY="$OUT/summary.tsv"
printf "Test\tExpected\tActual\tResult\n" > "$SUMMARY"

passed=0
failed=0
skipped=0

normalize() {
    sed "s|$PWD|\$DIR|g" "$1" | tr -d '\r'
}

run_test() {
    local src="$1"
    local name="${src#"$UI_DIR"/}"
    local base="${src%.rs}"
    local log="$OUT/$(echo "$name" | tr '/' '_')"
    local wasm="${log}.wasm"

    local mode="check-fail"
    local edition=""
    local extra_flags=""
    local error_pattern=""
    local unsupported=0

    # Read compiletest directives.
    while IFS= read -r line; do
        case "$line" in
            *"//@ check-pass"*) mode="check-pass" ;;
            *"//@ check-fail"*) mode="check-fail" ;;
            *"//@ build-pass"*) mode="build-pass" ;;
            *"//@ build-fail"*) mode="build-fail" ;;
            *"//@ run-pass"*) mode="run-pass" ;;
            *"//@ run-fail-or-crash"*) mode="run-fail-or-crash" ;;
            *"//@ run-fail"*) mode="run-fail" ;;
            *"//@ run-crash"*) mode="run-crash" ;;
            *"//@ edition:"*)
                edition=$(echo "$line" | sed 's/.*edition:[[:space:]]*//')
                ;;
            *"//@ compile-flags:"*)
                extra_flags=$(echo "$line" | sed 's/.*compile-flags:[[:space:]]*//')
                ;;
            *"//@ error-pattern:"*)
                error_pattern=$(echo "$line" | sed 's/.*error-pattern:[[:space:]]*//')
                ;;
            *"//@ revisions:"*|*"//@["*|*"//@ aux-build:"*|*"//@ aux-crate:"*|*"//@ proc-macro:"*|*"//@ run-rustfix"*|*"//@ normalize-"*|*"//@ only-"*|*"//@ ignore-"*|*"//@ needs-"*)
                unsupported=1
                ;;
        esac
    done < "$src"

    if [ "$unsupported" -eq 1 ]; then
        printf "%s\t%s\tSKIP\tSKIP\n" "$name" "$mode" >> "$SUMMARY"
        skipped=$((skipped + 1))
        printf "\033[33m[SKIP]\033[0m %s (unsupported directive)\n" "$name"
        return
    fi

    local flags=()
    [ -n "$edition" ] && flags+=(--edition "$edition")

    if [ -n "$extra_flags" ]; then
        read -r -a parsed_flags <<< "$extra_flags"
        flags+=("${parsed_flags[@]}")
    fi

    local emit_flags=()

    case "$mode" in
        check-pass|check-fail|build-fail)
            emit_flags+=(--emit=metadata -o "${log}.rmeta")
            ;;
        *)
            emit_flags+=(-o "$wasm")
            ;;
    esac

    rm -f "$wasm" "${log}.rmeta"

    #echo "Testing: $name"

    "$WASMTIME" "$RUSTC" "$src" "${flags[@]}" \
        "${emit_flags[@]}" > "${log}.stdout" 2> "${log}.stderr"
    local compile_status=$?

    local actual="PASS"
    local expected="$mode"

    case "$mode" in
        check-fail|build-fail)
            [ "$compile_status" -eq 0 ] && actual="UNEXPECTED_PASS"
            ;;
        check-pass|build-pass|run-pass|run-fail|run-fail-or-crash|run-crash)
            [ "$compile_status" -ne 0 ] && actual="COMPILE_FAIL"
            ;;
    esac

    # Run executable tests.
    if [ "$compile_status" -eq 0 ] &&
       [[ "$mode" == run-* ]]; then

        "$WASMTIME" "$wasm" > "${log}.run.stdout" 2> "${log}.run.stderr"
        local run_status=$?

        case "$mode" in
            run-pass)
                [ "$run_status" -ne 0 ] && actual="RUN_FAIL"
                ;;
            run-fail)
                if [ "$run_status" -eq 0 ] || [ "$run_status" -gt 127 ]; then
                    actual="WRONG_RUN_STATUS"
                fi
                ;;
            run-fail-or-crash)
                [ "$run_status" -eq 0 ] && actual="RUN_UNEXPECTED_PASS"
                ;;
            run-crash)
                if [ "$run_status" -le 127 ]; then
                    actual="EXPECTED_CRASH_NOT_FOUND"
                fi
                ;;
        esac
    fi

    # Check error-pattern.
    if [ -n "$error_pattern" ] &&
       ! grep -Fq "$error_pattern" "${log}.stderr"; then
        actual="ERROR_PATTERN_MISSING"
    fi

    # Compare compiler output with reference snapshots.
    for ext in stderr stdout; do
        expected_file="${base}.${ext}"
        actual_file="${log}.${ext}"

        if [ -f "$expected_file" ]; then
            normalize "$expected_file" > "${log}.expected.${ext}"
            normalize "$actual_file" > "${log}.actual.${ext}"

            if ! diff -q "${log}.expected.${ext}" \
                          "${log}.actual.${ext}" >/dev/null; then
                actual="OUTPUT_MISMATCH"
                diff -u "${log}.expected.${ext}" \
                        "${log}.actual.${ext}" > "${log}.${ext}.diff"
            fi
        fi
    done

    if [ "$actual" = "PASS" ]; then
        passed=$((passed + 1))
        printf "\033[32m[ OK ]\033[0m %s\n" "$name"
    else
        failed=$((failed + 1))
        printf "\033[31m[ KO ]\033[0m %s (%s)\n" "$name" "$actual"
    fi

    printf "%s\t%s\t%s\t%s\n" \
        "$name" "$expected" "$actual" \
        "$([ "$actual" = PASS ] && echo PASS || echo FAIL)" >> "$SUMMARY"
}

if [ ! -f "$RUSTC" ]; then
    echo "Compiler not found: $RUSTC"
    exit 2
fi

if ! command -v "$WASMTIME" >/dev/null 2>&1; then
    echo "Wasmtime not found: $WASMTIME"
    exit 2
fi

if [ ! -d "$UI_DIR" ]; then
    echo "Directory not found: $UI_DIR"
    exit 2
fi

while IFS= read -r src; do
    run_test "$src"
done < <(find "$UI_DIR" -type f -name '*.rs' | sort)

echo
echo "========== UI TEST SUMMARY =========="
printf "\033[32mPassed : %s\033[0m\n" "$passed"
printf "\033[31mFailed : %s\033[0m\n" "$failed"
printf "\033[33mSkipped: %s\033[0m\n" "$skipped"
echo "Total  : $((passed + failed + skipped))"
echo "Report : $SUMMARY"
