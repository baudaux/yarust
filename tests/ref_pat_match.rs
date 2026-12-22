//@ run-pass
fn foo(s: &i32) -> bool {
    match s {
        &3 => true,
        _ => false,
    }
}

fn main() {
    let x = 3;
    assert!(foo(&x));
    assert!(!foo(&5));
}
