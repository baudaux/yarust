//@ check-fail
//@ error-pattern: cannot assign to `x` because it is borrowed
// Test: nested closure transitively captures outer borrow — mutation should fail

fn main() {
    let mut x = 5;
    let c1 = || {
        let c2 = || { let _ = x; };
        c2();
    };
    x = 10;
    c1();
}
