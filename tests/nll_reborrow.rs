//@ run-pass
// Test: reborrow then use original after reborrow dies (OK)

fn main() {
    let mut x = 5;
    let r1 = &mut x;
    let r2 = &*r1;
    assert_eq!(*r1, 5);
}
