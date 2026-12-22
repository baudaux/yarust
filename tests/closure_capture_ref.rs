//@ run-pass
// Test: closures capturing variables

fn main() {
    // Capture by shared ref
    let x = 10;
    let get_x = || x;
    assert_eq!(get_x(), 10);

    // Closure with args capturing env
    let base = 100;
    let add_base = |v: i32| base + v;
    assert_eq!(add_base(5), 105);
    assert_eq!(add_base(20), 120);

    // Multiple captures
    let a = 3;
    let b = 4;
    let sum_ab = || a + b;
    assert_eq!(sum_ab(), 7);
}
