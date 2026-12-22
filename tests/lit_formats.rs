//@ run-pass
// Test: hex, binary, octal, underscore literals

fn main() {
    let hex = 0xFF;
    let bin = 0b1010;
    let oct = 0o77;
    let under = 1_000_000;
    let hex_u = 0xFFFFu32;
    assert_eq!(hex, 255);
    assert_eq!(bin, 10);
    assert_eq!(oct, 63);
    assert_eq!(under, 1000000);
    assert_eq!(hex_u, 65535);
}
