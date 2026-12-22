//@ run-pass
fn main() {
    let mut x = 10;
    let r = &mut x;
    *r += 5;
    assert_eq!(x, 15);
}
