// expect: first = 10
// expect: longest = hello world
// expect: val = 42
// expect: method ret = 99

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
    println!("first = {}", *r);

    let s = "hello world";
    let t = "hi";
    let l = longest(s, t);
    println!("longest = {}", l);

    let h = Holder { val: 42 };
    println!("val = {}", *h.get_ref());

    let a = 99;
    let b = 1;
    let p = pick_first(&a, &b);
    println!("method ret = {}", *p);
}
