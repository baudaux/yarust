//@ check-fail
//@ error-pattern: cannot borrow `x` as mutable, as it is not declared as mutable
// Test: closure mutably capturing a non-mut variable should fail

fn main() {
    let x = 10;
    let mut inc = || {
        x = x + 1;
    };
}
