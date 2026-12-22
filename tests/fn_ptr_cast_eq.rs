//@ run-pass
fn foo() -> i32 { 1 }
fn main() {
    let a = foo;
    let b = foo;
    assert_eq!(a(), b());
}
