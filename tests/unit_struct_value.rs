//@ run-pass
struct A;
struct B;
struct C { a: i32, b: i32 }
fn main() {
    let _a = A;
    let _b = B;
    let c = C { a: 1, b: 2 };
    assert_eq!(c.a, 1);
    assert_eq!(c.b, 2);
}
