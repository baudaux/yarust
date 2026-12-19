// expect: 11
// expect: 9
// expect: 4
// expect: count = 3
// expect: total = 6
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
    println!("{}", arr[0]);
    println!("{}", arr[2]);
    println!("{}", arr[4]);

    // Compound assign on struct fields
    let c = Counter { count: 0, total: 0 };
    c.tick();
    c.tick();
    c.tick();
    println!("count = {}", c.count);
    println!("total = {}", c.total);
}
