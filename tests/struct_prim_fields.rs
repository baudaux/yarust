//@ run-pass
// Test: struct with mixed primitive type fields

struct Mixed {
    count: i32,
    value: f64,
    byte: u8,
}

fn main() {
    let m = Mixed { count: 10, value: 3.14, byte: 255 };
    assert_eq!(m.count, 10);
    assert!(m.value > 3.13);
    assert!(m.value < 3.15);
    assert_eq!(m.byte, 255);
}
