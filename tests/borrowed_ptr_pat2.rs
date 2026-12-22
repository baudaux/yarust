//@ run-pass
fn foo(x: &i32) -> i32 {
    match x {
        &v => v,
    }
}
fn main() {
    let a = 3;
    assert_eq!(foo(&a), 3);
}
