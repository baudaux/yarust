//@ run-pass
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
    assert_eq!(c.get(), 0);
    assert_eq!(c.inc(), 1);
}
