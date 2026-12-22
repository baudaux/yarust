fn main() {
    // Basic char-to-integer casts
    assert_eq!('Q' as isize, 0x51);
    assert_eq!('A' as u32, 65);
    assert_eq!('z' as i32, 122);
    assert_eq!('0' as i32, 48);

    // Escape sequences
    assert_eq!('\n' as i32, 10);
    assert_eq!('\r' as i32, 13);
    assert_eq!('\t' as i32, 9);
    assert_eq!('\\' as i32, 92);
    assert_eq!('\'' as i32, 39);
    assert_eq!('\0' as i32, 0);

    // Char comparisons
    assert!('a' < 'z');
    assert!('A' < 'a');

    // Char in match
    let c = 'B';
    let val = match c {
        'A' => 1,
        'B' => 2,
        'C' => 3,
        _ => 0,
    };
    assert_eq!(val, 2);
}
