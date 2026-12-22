//@ run-pass
// Test: Drop trait — destructor called when value goes out of scope

static mut DROPPED: bool = false;

struct Foo {
    x: i32,
}

impl Drop for Foo {
    fn drop(&mut self) {
        unsafe { DROPPED = true; }
    }
}

fn main() {
    {
        let f = Foo { x: 42 };
        unsafe { assert!(!DROPPED); }
    }
    unsafe { assert!(DROPPED); }
}
