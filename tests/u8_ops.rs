//@ run-pass
// Test: u8 arithmetic and cast

fn main() {
    let a: u8 = 200;
    assert_eq!(a, 200);
    let b: i32 = 300;
    let c: u8 = b as u8;
    assert_eq!(c, 44);
}
