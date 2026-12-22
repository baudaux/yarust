//@ check-fail
//@ error-pattern: cannot assign to `x` because it is borrowed
// Test: compound assignment (+=) while borrowed should fail

fn main() {
    let mut x = 5;
    let r = &x;
    x += 1;
    let _ = *r;
}
