//@ run-pass
fn main() {
    let f = |n: i32| n + 2;
    assert_eq!(f(40), 42);
}
