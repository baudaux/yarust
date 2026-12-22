//@ run-pass
// Test: function arguments and returns with non-i32 primitive types

fn add_f64(a: f64, b: f64) -> f64 {
    a + b
}

fn mul_i64(a: i64, b: i64) -> i64 {
    a * b
}

fn main() {
    let r = add_f64(3.0, 4.5);
    assert!(r > 7.4);
    assert!(r < 7.6);
    let m = mul_i64(15i64, 20i64);
    assert_eq!(m, 300i64);
}
