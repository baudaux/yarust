//@ run-pass
fn swap(a: i32, b: i32) -> (i32, i32) {
    (b, a)
}

fn min_max(a: i32, b: i32) -> (i32, i32) {
    if a < b { (a, b) } else { (b, a) }
}

fn main() {
    let (x, y) = swap(10, 20);
    assert_eq!(x, 20);
    assert_eq!(y, 10);

    let (lo, hi) = min_max(42, 7);
    assert_eq!(lo, 7);
    assert_eq!(hi, 42);
}
