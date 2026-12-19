// Test: assigning to field while different field is borrowed (OK, disjoint)
// expect: rb=2

struct Pair { a: i32, b: i32 }

fn main() {
    let mut p = Pair { a: 1, b: 2 };
    let rb = &p.b;
    p.a = 10;
    println!("rb={}", *rb);
}
