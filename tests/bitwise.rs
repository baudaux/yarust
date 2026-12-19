// expect: a & b = 15
// expect: a | b = 255
// expect: a ^ b = 240
// expect: b << 4 = 240
// expect: a >> 4 = 15
// expect: 15 / 4 = 3
// expect: 15 % 4 = 3
fn main() {
    let a: i32 = 0xFF;
    let b: i32 = 0x0F;

    println!("a & b = {}", a & b);
    println!("a | b = {}", a | b);
    println!("a ^ b = {}", a ^ b);
    println!("b << 4 = {}", b << 4);
    println!("a >> 4 = {}", a >> 4);
    println!("15 / 4 = {}", 15 / 4);
    println!("15 % 4 = {}", 15 % 4);
}
