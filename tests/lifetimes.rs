//@ run-pass
// Explicit lifetime annotation
fn first<'a>(r: &'a i32) -> &'a i32 {
    r
}

// Elided lifetime (single input → output gets same lifetime)
fn identity(r: &i32) -> &i32 {
    r
}

// Multiple reference params with explicit lifetimes
fn pick_first<'a, 'b>(a: &'a i32, b: &'b i32) -> &'a i32 {
    a
}

// Multiple &str inputs require explicit lifetime annotation
fn longest<'a>(a: &'a str, b: &str) -> &'a str {
    a
}

struct Holder {
    val: i32,
}

impl Holder {
    // Elided: &self → & (self lifetime rule)
    fn get_ref(&self) -> &i32 {
        &self.val
    }
}

fn main() {
    let x = 10;
    let r = first(&x);
    assert_eq!(*r, 10);

    let s = "hello world";
    let t = "hi";
    let l = longest(s, t);
    assert_eq!(l, "hello world");

    let h = Holder { val: 42 };
    assert_eq!(*h.get_ref(), 42);

    let a = 99;
    let b = 1;
    let p = pick_first(&a, &b);
    assert_eq!(*p, 99);
}
