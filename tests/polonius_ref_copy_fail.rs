// Test: Polonius — ref copy preserves loan; assign while copy is live fails
// expect-compile-error: cannot assign to `x` because it is borrowed

fn main() {
    let mut x = 5;
    let r = &x;
    let r2 = r;
    x = 20;
    println!("{}", *r2);
}
