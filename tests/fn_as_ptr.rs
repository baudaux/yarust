//@ run-pass
fn test(x: i32) -> i32 { x + 1 }
fn main() {
    let f = test;
    let r = f(41);
    assert_eq!(r, 42);
}
