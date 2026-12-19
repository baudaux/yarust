// expect: abs(-5) = 5
// expect: abs(3) = 3
// expect: negative
// expect: zero
// expect: positive
fn abs(x: i32) -> i32 {
    if x < 0 { -x } else { x }
}

fn classify(n: i32) -> &str {
    if n < 0 {
        "negative"
    } else if n == 0 {
        "zero"
    } else {
        "positive"
    }
}

fn main() {
    println!("abs(-5) = {}", abs(-5));
    println!("abs(3) = {}", abs(3));
    println!("{}", classify(-10));
    println!("{}", classify(0));
    println!("{}", classify(42));
}
