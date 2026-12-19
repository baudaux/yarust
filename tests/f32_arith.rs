// Test: f32 arithmetic and println
// expect: 5.500000
// expect: 1.500000
// expect: 7.000000

fn main() {
    let a: f32 = 3.5f32;
    let b: f32 = 2.0f32;
    let sum = a + b;
    let diff = a - b;
    let prod = a * b;
    println!("{}", sum);
    println!("{}", diff);
    println!("{}", prod);
}
