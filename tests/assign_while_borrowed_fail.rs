// Test: assigning to variable while it is immutably borrowed
// expect-compile-error: cannot assign to `x` because it is borrowed

fn main() {
    let mut x = 5;
    let r = &x;
    x = 10;
    println!("{}", *r);
}
