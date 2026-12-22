//@ run-pass
fn main() {
    let s = format!("hello world");
    assert_eq!(s, "hello world");

    let x = 42;
    let msg = format!("x = {}", x);
    assert_eq!(msg, "x = 42");

    let a = 3;
    let b = 4;
    let result = format!("{} + {} = {}", a, b, a + b);
    assert_eq!(result, "3 + 4 = 7");

    assert_eq!(result.len(), 9);
}
