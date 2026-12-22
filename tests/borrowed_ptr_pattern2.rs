//@ run-pass
fn main() {
    let x = 42;
    let r = &x;
    match r {
        &v => assert_eq!(v, 42),
    }
}
