//@ run-pass
fn main() {
    let x: i32 = 10;
    let y: i32 = 20;
    let z: i32 = x + y;
    assert_eq!(z, 30);
}
