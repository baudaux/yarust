//@ run-pass
// Test: structs with many fields

struct Large {
    a: i32,
    b: i32,
    c: i32,
    d: i32,
    e: i32,
    f: i32,
    g: i32,
    h: i32,
}

fn main() {
    let s = Large { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8 };
    assert_eq!(s.a, 1);
    assert_eq!(s.h, 8);
    assert_eq!(s.a + s.b + s.c + s.d + s.e + s.f + s.g + s.h, 36);
}
