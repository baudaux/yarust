// Test: struct without #[derive(Copy)] is non-Copy — use-after-move should fail
// expect-compile-error: use of moved value: `p`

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
