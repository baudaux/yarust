//@ check-fail
//@ error-pattern: use of moved value: `p.a`
struct Pair {
    a: String,
    b: String,
}

fn main() {
    let p = Pair { a: String::from("hello"), b: String::from("world") };
    let _x = p.a;    // partial move of p.a
    let _y = p.a;    // ERROR: p.a already moved
}
