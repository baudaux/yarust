// expect: negative
// expect: zero
// expect: small
// expect: medium
// expect: large
fn classify(x: i32) -> &str {
    match x {
        n if n < 0 => "negative",
        n if n == 0 => "zero",
        n if n <= 10 => "small",
        n if n <= 100 => "medium",
        _ => "large",
    }
}

fn main() {
    println!("{}", classify(-5));
    println!("{}", classify(0));
    println!("{}", classify(7));
    println!("{}", classify(50));
    println!("{}", classify(999));
}
