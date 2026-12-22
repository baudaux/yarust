//@ run-pass
fn identity<T>(x: T) -> T {
    { x }
}
fn main() {
    assert_eq!(identity(7), 7);
}
