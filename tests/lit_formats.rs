// Test: hex, binary, octal, underscore literals
// expect: 255
// expect: 10
// expect: 63
// expect: 1000000
// expect: 65535

fn main() {
    let hex = 0xFF;
    let bin = 0b1010;
    let oct = 0o77;
    let under = 1_000_000;
    let hex_u = 0xFFFFu32;
    println!("{}", hex);
    println!("{}", bin);
    println!("{}", oct);
    println!("{}", under);
    println!("{}", hex_u);
}
