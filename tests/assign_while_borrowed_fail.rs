//@ check-fail
//@ error-pattern: cannot assign to `x` because it is borrowed
// Test: assigning to variable while it is immutably borrowed

fn main() {
    let mut x = 5;
    let r = &x;
    x = 10;
    let _ = *r;
}
