// Test: NLL allows assign after borrow is no longer used
// expect: 5
// expect: x=10

fn main() {
    let mut x = 5;
    let r = &x;
    println!("{}", *r);
    x = 10;
    println!("x={}", x);
}
