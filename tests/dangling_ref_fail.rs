// Test: returning reference to local variable should fail
// expect-compile-error: cannot return reference to local variable `x`

fn dangling() -> &i32 {
    let x = 42;
    &x
}

fn main() {}
