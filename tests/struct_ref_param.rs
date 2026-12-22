//@ run-pass
// Test: returning struct containing reference to parameter (OK)

struct Ref<'a> {
    r: &'a i32,
}

fn wrap<'a>(x: &'a i32) -> Ref<'a> {
    Ref { r: x }
}

fn main() {
    let a = 42;
    let w = wrap(&a);
    assert_eq!(*w.r, 42);
}
