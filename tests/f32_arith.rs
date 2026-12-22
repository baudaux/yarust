//@ run-pass
// Test: f32 arithmetic

fn main() {
    let a: f32 = 3.5f32;
    let b: f32 = 2.0f32;
    let sum = a + b;
    let diff = a - b;
    let prod = a * b;
    assert!(sum > 5.4f32);
    assert!(sum < 5.6f32);
    assert!(diff > 1.4f32);
    assert!(diff < 1.6f32);
    assert!(prod > 6.9f32);
    assert!(prod < 7.1f32);
}
