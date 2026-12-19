// Test: u32 arithmetic with unsigned division and comparison
// expect: 15
// expect: 3
// expect: true

fn main() {
    let a: u32 = 15;
    let b: u32 = 5;
    let sum = a + b * 2 - b * 2;
    let quot = a / b;
    println!("{}", sum);
    println!("{}", quot);
    if a > b {
        println!("true");
    }
}
