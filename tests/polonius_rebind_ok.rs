//@ run-pass
// Test: Polonius — rebinding a reference drops the old loan (OK)

fn main() {
    let mut x = 5;
    let y = 10;
    let mut r = &x;
    r = &y;
    x = 20;
    assert_eq!(x, 20);
}
