//@ run-pass
// Test: method signature awareness — &self vs &mut self vs self

struct Counter {
    count: i32,
}

impl Counter {
    fn get(&self) -> i32 {
        self.count
    }

    fn inc(&mut self) {
        self.count = self.count + 1;
    }

    fn into_count(self) -> i32 {
        self.count
    }
}

fn main() {
    let mut c = Counter { count: 0 };
    // &self method: shared borrow — can call multiple times
    assert_eq!(c.get(), 0);

    // &mut self method: mutable borrow — OK because no conflicting borrows
    c.inc();
    assert_eq!(c.get(), 1);

    // self method: moves the receiver (non-Copy struct)
    let c2 = Counter { count: 42 };
    let val = c2.into_count();
    assert_eq!(val, 42);
}
