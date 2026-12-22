//@ run-pass
struct Counter {
    count: i32,
    total: i32,
}

impl Counter {
    fn tick(&self) {
        self.count += 1;
        self.total += self.count;
    }
}

fn main() {
    // Compound assign on array elements
    let arr = [1, 2, 3, 4, 5];
    arr[0] += 10;
    arr[2] *= 3;
    arr[4] -= 1;
    assert_eq!(arr[0], 11);
    assert_eq!(arr[2], 9);
    assert_eq!(arr[4], 4);

    // Compound assign on struct fields
    let c = Counter { count: 0, total: 0 };
    c.tick();
    c.tick();
    c.tick();
    assert_eq!(c.count, 3);
    assert_eq!(c.total, 6);
}
