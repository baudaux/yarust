// Test: method signature awareness — &self vs &mut self vs self
// expect: len=0
// expect: len=1
// expect: val=42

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
    println!("len={}", c.get());

    // &mut self method: mutable borrow — OK because no conflicting borrows
    c.inc();
    println!("len={}", c.get());

    // self method: moves the receiver (non-Copy struct)
    let c2 = Counter { count: 42 };
    let val = c2.into_count();
    println!("val={}", val);
}
