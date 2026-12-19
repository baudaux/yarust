// Test: i64 arithmetic, comparisons, and println
// expect: 3000000000
// expect: 1000000000
// expect: true
// expect: -1000000000

fn main() {
    let a: i64 = 2000000000i64;
    let b: i64 = 1000000000i64;
    let sum = a + b;
    let diff = a - b;
    println!("{}", sum);
    println!("{}", diff);
    if a > b {
        println!("true");
    }
    let neg = -b;
    println!("{}", neg);
}
