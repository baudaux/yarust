// Test: nested closure transitively captures outer borrow — mutation should fail
// expect-compile-error: cannot assign to `x` because it is borrowed

fn main() {
    let mut x = 5;
    let c1 = || {
        let c2 = || println!("{}", x);
        c2();
    };
    x = 10;
    c1();
}
