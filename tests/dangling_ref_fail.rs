//@ check-fail
//@ error-pattern: cannot return reference to local variable `x`
// Test: returning reference to local variable should fail

fn dangling() -> &i32 {
    let x = 42;
    &x
}

fn main() {}
