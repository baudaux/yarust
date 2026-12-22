//@ run-pass
fn foo() -> i32 { 1 }
fn bar() -> i32 { 2 }
fn main() {
    let a = foo;
    let b = foo;
    assert_eq!(a(), b());
}
