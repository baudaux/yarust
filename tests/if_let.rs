//@ run-pass
enum Color {
    Red,
    Green,
    Blue,
}

fn describe(c: Color) -> &str {
    if let Color::Red = c {
        "red"
    } else if let Color::Green = c {
        "green"
    } else {
        "blue"
    }
}

fn main() {
    let c: Color = Color::Green;
    assert_eq!(describe(c), "green");

    let val: i32 = 42;
    let mut matched = false;
    if let 42 = val {
        matched = true;
    }
    assert!(matched);

    let mut matched99 = false;
    if let 99 = val {
        matched99 = true;
    }
    assert!(!matched99);
}
