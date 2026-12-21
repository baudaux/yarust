// expect: 42
struct Y<T> { y: T }
impl<T> Y<T> {
    fn get(&self) -> T {
        self.y
    }
    fn set(&mut self, val: T) {
        self.y = val;
    }
}
fn main() {
    let mut w = Y { y: 10 };
    w.set(42);
    println!("{}", w.get());
}
