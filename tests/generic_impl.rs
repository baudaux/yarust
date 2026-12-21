// expect: 42
struct Wrapper<T> {
    value: T,
}

impl<T> Wrapper<T> {
    fn new(value: T) -> Wrapper<T> {
        Wrapper { value }
    }

    fn get(&self) -> T {
        self.value
    }
}

fn main() {
    let w = Wrapper::new(42);
    println!("{}", w.get());
}
