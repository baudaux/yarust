//@ check-fail
//@ error-pattern: cannot assign to `x` because it is borrowed
// Test: Polonius — ref copy preserves loan; assign while copy is live fails

fn main() {
    let mut x = 5;
    let r = &x;
    let r2 = r;
    x = 20;
    let _ = *r2;
}
