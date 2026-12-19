// Test: compound assignment with non-i32 types
// expect: 15.000000
// expect: 30

fn main() {
    let mut x: f64 = 10.0;
    x += 5.0;
    println!("{}", x);
    let mut y: i64 = 10i64;
    y += 20i64;
    println!("{}", y);
}
