//@ run-pass
fn choose<T>(a: T, b: T, c: bool) -> T {
    if c { a } else { b }
}
fn main() {
    assert_eq!(choose(1, 2, true), 1);
}
