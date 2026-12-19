// Test: closure mutably captures x (via +=), then shared borrow of x — should fail
// expect-compile-error: cannot borrow `x` as immutable because it is also borrowed as mutable

fn main() {
    let mut x = 5;
    let mut c = || { x += 1; };
    let r = &x;
    c();
    println!("{}", *r);
}
