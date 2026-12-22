//@ run-pass
struct Wrapper(i32);
fn main() {
    let mut w = Wrapper(1);
    w.0 += 2;
    assert_eq!(w.0, 3);
}
