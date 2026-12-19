// Test: closure captures shared borrow — mutation while closure is live should fail
// expect-compile-error: cannot assign to `x` because it is borrowed

fn main() {
    let mut x = 5;
    let c = || println!("{}", x);
    x = 10;
    c();
}
