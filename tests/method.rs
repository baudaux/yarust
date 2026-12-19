// expect: val = 0
// expect: inc = 1
struct Counter {
    val: i32,
}

impl Counter {
    fn new() -> Counter {
        Counter { val: 0 }
    }

    fn inc(&self) -> i32 {
        self.val + 1
    }

    fn get(&self) -> i32 {
        self.val
    }
}

fn main() {
    let c: Counter = Counter::new();
    println!("val = {}", c.get());
    println!("inc = {}", c.inc());
}
