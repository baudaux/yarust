//@ run-pass
// Test: match borrows scrutinee through patterns

fn describe(n: i32) -> i32 {
    match n {
        1 => 1,
        _ => n,
    }
}

fn main() {
    assert_eq!(describe(1), 1);
    assert_eq!(describe(42), 42);
}
