// Test: struct with lifetime parameter
// expect: val=42

struct Wrapper<'a> {
    inner: &'a i32,
}

fn get_val<'a>(w: &Wrapper<'a>) -> &'a i32 {
    w.inner
}

fn main() {
    let x = 42;
    let w = Wrapper { inner: &x };
    println!("val={}", *w.inner);
}
