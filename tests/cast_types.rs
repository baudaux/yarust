// Test: cross-type casts between i32, i64, f64
// expect: 42
// expect: 42
// expect: 3

fn main() {
    let a: i32 = 42;
    let b: i64 = a as i64;
    let c: i32 = b as i32;
    println!("{}", b);
    println!("{}", c);
    let d: f64 = 3.99;
    let e: i32 = d as i32;
    println!("{}", e);
}
