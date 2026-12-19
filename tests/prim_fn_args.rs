// Test: function arguments and returns with non-i32 primitive types
// expect: 7.500000
// expect: 300

fn add_f64(a: f64, b: f64) -> f64 {
    a + b
}

fn mul_i64(a: i64, b: i64) -> i64 {
    a * b
}

fn main() {
    let r = add_f64(3.0, 4.5);
    println!("{}", r);
    let m = mul_i64(15i64, 20i64);
    println!("{}", m);
}
