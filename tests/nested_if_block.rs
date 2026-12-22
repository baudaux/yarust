//@ run-pass
fn foo(x: i32) -> i32 {
    let y = if x > 0 {
        let a = x + 2;
        a
    } else {
        0
    };
    y
}
fn main() {
    assert_eq!(foo(5), 7);
}
