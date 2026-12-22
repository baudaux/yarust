//@ run-pass
fn main() {
    let a = 3;
    let b = 4;
    let (&x, &y) = (&a, &b);
    assert_eq!(x + y, 7);
}
