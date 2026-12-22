//@ run-pass
// Test: cross-type casts between i32, i64, f64

fn main() {
    let a: i32 = 42;
    let b: i64 = a as i64;
    let c: i32 = b as i32;
    assert_eq!(b, 42i64);
    assert_eq!(c, 42);
    let d: f64 = 3.99;
    let e: i32 = d as i32;
    assert_eq!(e, 3);
}
