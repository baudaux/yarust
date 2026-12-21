// expect: 7
struct Y<T> { y: T }
impl<T> Y<T> {
    fn new(val: T) -> Y<T> {
        Y { y: val }
    }
}
fn main() {
    let w = Y::new(7);
    println!("{}", w.y);
}
