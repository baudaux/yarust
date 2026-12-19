// Test: assigning to variable while it is mutably borrowed
// expect-compile-error: cannot assign to `x` because it is borrowed

fn main() {
    let mut x = 5;
    let r = &mut x;
    x = 10;
    *r = 20;
}
