//@ check-fail
//@ error-pattern: cannot assign to `p.a` because it is borrowed
// Test: assigning to field while that same field is borrowed

struct Pair { a: i32, b: i32 }

fn main() {
    let mut p = Pair { a: 1, b: 2 };
    let ra = &p.a;
    p.a = 10;
    let _ = *ra;
}
