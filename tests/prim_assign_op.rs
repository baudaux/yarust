//@ run-pass
// Test: compound assignment with non-i32 types

fn main() {
    let mut x: f64 = 10.0;
    x += 5.0;
    assert!(x > 14.9);
    assert!(x < 15.1);
    let mut y: i64 = 10i64;
    y += 20i64;
    assert_eq!(y, 30i64);
}
