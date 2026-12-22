//@ run-pass
// Test: multi-file compilation — mod loads from separate .rs file

mod _math;

fn main() {
    let sum = _math::add(10, 20);
    assert_eq!(sum, 30);
    let product = _math::mul(10, 20);
    assert_eq!(product, 200);
}
