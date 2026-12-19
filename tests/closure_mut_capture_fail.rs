// Test: closure mutably capturing a non-mut variable should fail
// expect-compile-error: cannot borrow `x` as mutable, as it is not declared as mutable

fn main() {
    let x = 10;
    let mut inc = || {
        x = x + 1;
    };
}
