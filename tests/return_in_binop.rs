//@ run-pass
fn add_or_bail(x: i32) -> i32 {
    x + { return x }
}
fn main() {
    assert_eq!(add_or_bail(4), 4);
}
