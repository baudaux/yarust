// expect: count = 3
struct Counter {
    val: i32,
}

impl Counter {
    fn new() -> Counter {
        Counter { val: 0 }
    }

    fn inc(&self) {
        self.val = self.val + 1;
    }

    fn get(&self) -> i32 {
        self.val
    }
}

fn main() {
    let c = Counter::new();
    c.inc();
    c.inc();
    c.inc();
    println!("count = {}", c.get());
}
