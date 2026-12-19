// expect: 300 as u8 = 44
// expect: -1 as u8 = 255
// expect: 256 as u8 = 0
// expect: 0 as bool = 0
// expect: 42 as bool = 1
// expect: 65535 as u8 = 255
fn main() {
    let x: i32 = 300;
    let y = x as u8;
    println!("300 as u8 = {}", y);

    let a: i32 = -1;
    let b = a as u8;
    println!("-1 as u8 = {}", b);

    let c: i32 = 256;
    let d = c as u8;
    println!("256 as u8 = {}", d);

    let e: i32 = 0;
    let f: i32 = 42;
    println!("0 as bool = {}", e as bool as i32);
    println!("42 as bool = {}", f as bool as i32);

    let g: i32 = 65535;
    println!("65535 as u8 = {}", g as u8);
}
