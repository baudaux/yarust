// Test: Polonius — rebinding a reference drops the old loan (OK)
// expect: 20

fn main() {
    let mut x = 5;
    let y = 10;
    let mut r = &x;
    r = &y;
    x = 20;
    println!("{}", x);
}
