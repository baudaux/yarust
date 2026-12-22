//@ run-pass
fn main() {
    let x = 23;
    let y = 42;
    let z = x + y;
    assert_eq!(z, 65);
}
