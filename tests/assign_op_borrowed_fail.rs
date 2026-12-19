// Test: compound assignment (+=) while borrowed should fail
// expect-compile-error: cannot assign to `x` because it is borrowed

fn main() {
    let mut x = 5;
    let r = &x;
    x += 1;
    println!("{}", *r);
}
