//@ check-fail
//@ error-pattern: cannot borrow `p.a` as mutable more than once at a time
struct Point {
    a: i32,
    b: i32,
}

fn use_ref(_r: &mut i32) {}

fn main() {
    // Same-field double mutable borrow: ERROR
    let mut p = Point { a: 1, b: 2 };
    let r1 = &mut p.a;
    let r2 = &mut p.a;  // ERROR: same field
    use_ref(r1);
}
