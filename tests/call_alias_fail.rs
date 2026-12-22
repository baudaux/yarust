//@ check-fail
//@ error-pattern: cannot borrow `a` as immutable because it is also borrowed as mutable
// Test: passing &mut a and &a to same call should fail (aliasing)

fn foo(x: &mut i32, y: &i32) -> i32 {
    *x = *y + 1;
    *x
}

fn main() {
    let mut a = 10;
    let r = foo(&mut a, &a);
}
