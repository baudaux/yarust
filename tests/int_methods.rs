//@ run-pass
fn main() {
    let x = -5;
    assert_eq!(x.abs(), 5);
    assert_eq!(3.abs(), 3);

    assert_eq!(3.min(7), 3);
    assert_eq!(3.max(7), 7);
    assert_eq!(2.pow(10), 1024);

    // Chained
    let a = -5;
    assert_eq!(a.abs().min(10), 5);
}
