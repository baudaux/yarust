//@ check-fail
//@ error-pattern: cannot assign to `x` because it is borrowed
// Test: Polonius — ref copy then rebind: copy still holds old loan

fn main() {
    let mut x = 5;
    let y = 10;
    let mut r = &x;
    let r2 = r;
    r = &y;
    x = 20;
    let _ = *r2;
}
