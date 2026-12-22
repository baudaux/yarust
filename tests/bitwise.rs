//@ run-pass
fn main() {
    let a: i32 = 0xFF;
    let b: i32 = 0x0F;

    assert_eq!(a & b, 15);
    assert_eq!(a | b, 255);
    assert_eq!(a ^ b, 240);
    assert_eq!(b << 4, 240);
    assert_eq!(a >> 4, 15);
    assert_eq!(15 / 4, 3);
    assert_eq!(15 % 4, 3);
}
