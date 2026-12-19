// expect: x = 42
// expect: y = 100
// expect: 42 + 100 = 142
fn main() {
    let x: i32 = 42;
    let y: i32 = 100;
    let z: i32 = x + y;
    println!("x = {}", x);
    println!("y = {}", y);
    println!("{} + {} = {}", x, y, z);
}
