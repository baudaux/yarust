//@ run-pass
// Field-sensitive borrowing: disjoint field borrows don't conflict.

struct Point {
    a: i32,
    b: i32,
}

fn main() {
    // Mutable borrows of disjoint fields: OK (NLL + field-sensitive)
    let mut p = Point { a: 1, b: 2 };
    let ra = &mut p.a;
    let rb = &mut p.b;  // OK — different fields don't conflict
    assert_eq!(*rb, 2);

    // Shared borrows of same field: also OK
    let q = Point { a: 1, b: 2 };
    let s1 = &q.a;
    let s2 = &q.a;  // OK — shared+shared
    assert_eq!(*s2, 1);
}
