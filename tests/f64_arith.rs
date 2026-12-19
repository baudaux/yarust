// Test: f64 arithmetic, negation, comparison, and println
// expect: 7.500000
// expect: 2.500000
// expect: 12.500000
// expect: 2.000000
// expect: -5.000000
// expect: true

fn main() {
    let a: f64 = 5.0;
    let b: f64 = 2.5;
    let sum = a + b;
    let diff = a - b;
    let prod = a * b;
    let quot = a / b;
    let neg = -a;
    println!("{}", sum);
    println!("{}", diff);
    println!("{}", prod);
    println!("{}", quot);
    println!("{}", neg);
    let c: f64 = 3.14;
    let d: f64 = 2.71;
    if c > d {
        println!("true");
    } else {
        println!("false");
    }
}
