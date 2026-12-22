//@ run-pass
// Partial moves: move individual fields while keeping others accessible.

struct Pair {
    a: String,
    b: String,
}

fn consume_str(s: String) {}

fn main() {
    // Move field a, but b is still usable
    let p = Pair { a: String::from("hello"), b: String::from("world") };
    let _x = p.a;      // partial move of p.a
    assert_eq!(p.b, "world");  // OK — p.b not moved

    // Another partial move: move first, keep second
    let q = Pair { a: String::from("foo"), b: String::from("bar") };
    consume_str(q.a);  // move q.a via function call
    assert_eq!(q.b, "bar");  // OK — q.b still valid
}
