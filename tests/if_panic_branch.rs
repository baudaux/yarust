//@ run-pass
fn foo(x: i32) -> i32 {
    if x > 0 { x } else { panic!("negative") }
}
fn main() {
    assert_eq!(foo(5), 5);
}
