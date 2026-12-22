fn main() {
    // Bitwise NOT on integers
    assert_eq!(!0xf0_isize & 0xff, 0xf);
    assert_eq!(0xf0_isize | 0xf, 0xff);
    assert_eq!(!0_i32, -1);
    assert_eq!(!(-1_i32), 0);
    assert_eq!(!0xff_u8 as i32, -256); // !0xff = 0xFFFFFF00

    // Logical NOT on booleans
    assert_eq!(!true, false);
    assert_eq!(!false, true);
}
