//@ run-pass
// Test: f64 arithmetic, negation, comparison, and println

fn main() {
    let a: f64 = 5.0;
    let b: f64 = 2.5;
    let sum = a + b;
    let diff = a - b;
    let prod = a * b;
    let quot = a / b;
    let neg = -a;
    assert!(sum > 7.4);
    assert!(sum < 7.6);
    assert!(diff > 2.4);
    assert!(diff < 2.6);
    assert!(prod > 12.4);
    assert!(prod < 12.6);
    assert!(quot > 1.9);
    assert!(quot < 2.1);
    assert!(neg < -4.9);
    let c: f64 = 3.14;
    let d: f64 = 2.71;
    assert!(c > d);
}
