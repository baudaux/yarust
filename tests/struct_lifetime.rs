//@ run-pass
// Test: struct with lifetime parameter

struct Wrapper<'a> {
    inner: &'a i32,
}

fn get_val<'a>(w: &Wrapper<'a>) -> &'a i32 {
    w.inner
}

fn main() {
    let x = 42;
    let w = Wrapper { inner: &x };
    assert_eq!(*w.inner, 42);
}
