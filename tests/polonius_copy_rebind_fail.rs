// Test: Polonius — ref copy then rebind: copy still holds old loan
// expect-compile-error: cannot assign to `x` because it is borrowed

fn main() {
    let mut x = 5;
    let y = 10;
    let mut r = &x;
    let r2 = r;
    r = &y;
    x = 20;
    println!("{}", *r2);
}
