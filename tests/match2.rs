//@ run-pass
fn classify(n: i32) -> &str {
    match n {
        0 => "zero",
        1 | 2 | 3 => "small",
        4..=10 => "medium",
        _ => "large",
    }
}

fn main() {
    assert_eq!(classify(0), "zero");
    assert_eq!(classify(1), "small");
    assert_eq!(classify(3), "small");
    assert_eq!(classify(5), "medium");
    assert_eq!(classify(10), "medium");
    assert_eq!(classify(11), "large");
}
