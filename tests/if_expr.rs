//@ run-pass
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
    assert_eq!(abs(-5), 5);
    assert_eq!(abs(3), 3);
    assert_eq!(classify(-10), "negative");
    assert_eq!(classify(0), "zero");
    assert_eq!(classify(42), "positive");
}
