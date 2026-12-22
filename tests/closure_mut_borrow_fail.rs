//@ check-fail
//@ error-pattern: cannot borrow `x` as immutable because it is also borrowed as mutable
// Test: closure mutably captures x (via +=), then shared borrow of x — should fail

fn main() {
    let mut x = 5;
    let mut c = || { x += 1; };
    let r = &x;
    c();
    let _ = *r;
}
