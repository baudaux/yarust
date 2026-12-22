//@ check-fail
//@ error-pattern: cannot use `r1` because it was mutably borrowed
// Test: using original ref while reborrow is active should fail

fn main() {
    let mut x = 42;
    let mut y = 0;
    let r1 = &mut x;
    let r2 = &mut *r1;  // reborrow: r2 borrows through r1
    y = *r1;              // ERROR: r1 is mutably borrowed by r2
    y = *r2;              // r2 still active here
}
