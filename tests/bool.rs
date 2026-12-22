//@ run-pass
fn main() {
    let a: bool = true;
    let b: bool = false;
    let c: bool = a && b;
    let d: bool = a || b;
    let e: bool = !a;

    assert!(a);
    assert!(!b);
    assert!(d);
    assert!(!c);
    assert!(!e);
}
