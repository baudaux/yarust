// Test: u8 arithmetic and cast
// expect: 200
// expect: 44

fn main() {
    let a: u8 = 200;
    println!("{}", a);
    let b: i32 = 300;
    let c: u8 = b as u8;
    println!("{}", c);
}
