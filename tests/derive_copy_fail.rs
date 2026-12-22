//@ check-fail
//@ error-pattern: use of moved value: `p`
// Test: struct without #[derive(Copy)] is non-Copy — use-after-move should fail

struct Pair {
    a: i32,
    b: i32,
}

fn consume(p: Pair) {}

fn main() {
    let p = Pair { a: 1, b: 2 };
    consume(p);
    consume(p);  // ERROR: p was moved
}
