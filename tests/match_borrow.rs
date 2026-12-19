// Test: match borrows scrutinee through patterns
// expect: got one
// expect: got other: 42

fn describe(n: i32) {
    match n {
        1 => println!("got one"),
        _ => println!("got other: {}", n),
    }
}

fn main() {
    describe(1);
    describe(42);
}
