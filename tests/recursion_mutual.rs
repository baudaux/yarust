//@ run-pass
// Test: mutual recursion

fn is_odd(n: i32) -> bool {
    if n == 0 { false } else { is_even(n - 1) }
}

fn is_even(n: i32) -> bool {
    if n == 0 { true } else { is_odd(n - 1) }
}

fn main() {
    assert!(is_even(0));
    assert!(!is_odd(0));
    assert!(is_even(10));
    assert!(is_odd(7));
    assert!(!is_even(3));
    assert!(!is_odd(4));
}
