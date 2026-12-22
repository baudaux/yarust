//@ run-pass
// Test: NLL allows assign after borrow is no longer used

fn main() {
    let mut x = 5;
    let r = &x;
    assert_eq!(*r, 5);
    x = 10;
    assert_eq!(x, 10);
}
