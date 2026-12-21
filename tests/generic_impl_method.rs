// expect: 99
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
    println!("{}", w.get());
}
