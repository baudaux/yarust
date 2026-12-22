//@ run-pass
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
    assert_eq!(classify(-5), "negative");
    assert_eq!(classify(0), "zero");
    assert_eq!(classify(7), "small");
    assert_eq!(classify(50), "medium");
    assert_eq!(classify(999), "large");
}
