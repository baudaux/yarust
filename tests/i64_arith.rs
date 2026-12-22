//@ run-pass
// Test: i64 arithmetic, comparisons, and println

fn main() {
    let a: i64 = 2000000000i64;
    let b: i64 = 1000000000i64;
    let sum = a + b;
    let diff = a - b;
    assert_eq!(sum, 3000000000i64);
    assert_eq!(diff, 1000000000i64);
    assert!(a > b);
    let neg = -b;
    assert_eq!(neg, -1000000000i64);
}
