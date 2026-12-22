//@ run-pass
// Test: assigning to field while different field is borrowed (OK, disjoint)

struct Pair { a: i32, b: i32 }

fn main() {
    let mut p = Pair { a: 1, b: 2 };
    let rb = &p.b;
    p.a = 10;
    assert_eq!(*rb, 2);
}
