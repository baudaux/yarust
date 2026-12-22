//@ check-fail
//@ error-pattern: cannot assign to `x` because it is borrowed
// Test: closure captures shared borrow — mutation while closure is live should fail

fn main() {
    let mut x = 5;
    let c = || { let _ = x; };
    x = 10;
    c();
}
