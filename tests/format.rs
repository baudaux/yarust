//@ run-pass
fn main() {
    let x: i32 = 42;
    let y: i32 = 100;
    let z: i32 = x + y;
    assert_eq!(x, 42);
    assert_eq!(y, 100);
    assert_eq!(z, 142);
}
