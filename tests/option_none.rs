//@ run-pass
fn main() {
    let value: Option<i32> = None;
    let result = match value {
        Some(n) => n,
        None => 0,
    };
    assert_eq!(result, 0);
}
