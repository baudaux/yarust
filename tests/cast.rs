//@ run-pass
fn main() {
    let x: i32 = 300;
    let y = x as u8;
    assert_eq!(y, 44);

    let a: i32 = -1;
    let b = a as u8;
    assert_eq!(b, 255);

    let c: i32 = 256;
    let d = c as u8;
    assert_eq!(d, 0);

    let e: i32 = 0;
    let f: i32 = 42;
    assert_eq!(e as bool as i32, 0);
    assert_eq!(f as bool as i32, 1);

    let g: i32 = 65535;
    assert_eq!(g as u8, 255);
}
