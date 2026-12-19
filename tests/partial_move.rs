// Partial moves: move individual fields while keeping others accessible.
// expect: b field: world
// expect: second: bar

struct Pair {
    a: String,
    b: String,
}

fn consume_str(s: String) {}

fn main() {
    // Move field a, but b is still usable
    let p = Pair { a: String::from("hello"), b: String::from("world") };
    let _x = p.a;      // partial move of p.a
    println!("b field: {}", p.b);  // OK — p.b not moved

    // Another partial move: move first, keep second
    let q = Pair { a: String::from("foo"), b: String::from("bar") };
    consume_str(q.a);  // move q.a via function call
    println!("second: {}", q.b);  // OK — q.b still valid
}
