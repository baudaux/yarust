//@ run-pass
struct Y<T> { y: T }
impl<T> Y<T> {
    fn new(val: T) -> Y<T> {
        Y { y: val }
    }
    fn get(&self) -> T {
        self.y
    }
}
fn main() {
    let w = Y::new(99);
    assert_eq!(w.get(), 99);
}
