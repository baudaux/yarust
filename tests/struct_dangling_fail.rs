//@ check-fail
//@ error-pattern: cannot return reference to local variable `x`
// Test: returning struct containing reference to local variable

struct Ref<'a> {
    r: &'a i32,
}

fn make_ref() -> Ref {
    let x = 42;
    Ref { r: &x }
}

fn main() {}
