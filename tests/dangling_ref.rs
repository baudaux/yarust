//@ run-pass
// Test: returning reference to parameter is valid (no dangling)

fn identity(x: &i32) -> &i32 {
    x
}

fn main() {
    let a = 42;
    let r = identity(&a);
    assert_eq!(*r, 42);
}
