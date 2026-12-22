//@ run-pass
struct Wrapper(i32);

fn main() {
    let w = Wrapper(99);
    assert_eq!(w.0, 99);
}
