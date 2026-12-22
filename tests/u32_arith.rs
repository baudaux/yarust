//@ run-pass
// Test: u32 arithmetic with unsigned division and comparison

fn main() {
    let a: u32 = 15;
    let b: u32 = 5;
    let sum = a + b * 2 - b * 2;
    let quot = a / b;
    assert_eq!(sum, 15);
    assert_eq!(quot, 3);
    assert!(a > b);
}
