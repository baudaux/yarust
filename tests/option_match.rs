//@ run-pass
fn main() {
    let value = Some(42);
    let result = match value {
        Some(n) => n,
        None => 0,
    };
    assert_eq!(result, 42);
}
