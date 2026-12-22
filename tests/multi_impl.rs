//@ run-pass
// Test: multiple inherent impl blocks on the same struct

struct Counter {
    val: i32,
}

impl Counter {
    fn new() -> Counter {
        Counter { val: 0 }
    }

    fn get(&self) -> i32 {
        self.val
    }
}

impl Counter {
    fn inc(&mut self) {
        self.val += 1;
    }

    fn add(&mut self, n: i32) {
        self.val += n;
    }
}

fn main() {
    let mut c = Counter::new();
    assert_eq!(c.get(), 0);
    c.inc();
    assert_eq!(c.get(), 1);
    c.add(10);
    assert_eq!(c.get(), 11);
}
