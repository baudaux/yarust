//@ run-pass
// Test: numeric casts between types

fn main() {
    // i32 to i64
    let a: i32 = 42;
    let b: i64 = a as i64;
    assert_eq!(b, 42i64);

    // i64 to i32 (truncation)
    let c: i64 = 100i64;
    let d: i32 = c as i32;
    assert_eq!(d, 100);

    // i32 to f64
    let e: i32 = 7;
    let f: f64 = e as f64;
    assert!(f > 6.9);
    assert!(f < 7.1);

    // f64 to i32
    let g: f64 = 3.99;
    let h: i32 = g as i32;
    assert_eq!(h, 3);

    // u8 to i32
    let i: u8 = 200;
    let j: i32 = i as i32;
    assert_eq!(j, 200);

    // i32 to u8 (truncation)
    let k: i32 = 257;
    let l: u8 = k as u8;
    assert_eq!(l, 1);
}
