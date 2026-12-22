//@ check-fail
//@ error-pattern: cannot assign to `x` because it is borrowed
// Test: Polonius — conditional borrow; at join r might hold &x, so assign fails

fn main() {
    let mut x = 5;
    let y = 10;
    let r;
    if true {
        r = &y;
    } else {
        r = &x;
    }
    x = 20;
    let _ = *r;
}
