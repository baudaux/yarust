//@ run-pass
struct Y<T> { y: T }
impl<T> Y<T> {
    fn new(val: T) -> Y<T> {
        Y { y: val }
    }
}
fn main() {
    let w = Y::new(7);
    assert_eq!(w.y, 7);
}
