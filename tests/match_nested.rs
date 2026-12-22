//@ run-pass
// Test: nested match and match with multiple arms

enum Coin {
    Penny,
    Nickel,
    Dime,
    Quarter,
}

fn value(c: Coin) -> i32 {
    match c {
        Coin::Penny => 1,
        Coin::Nickel => 5,
        Coin::Dime => 10,
        Coin::Quarter => 25,
    }
}

fn classify(x: i32) -> i32 {
    match x {
        0 => 0,
        1 => 1,
        _ => match x > 0 {
            true => 2,
            false => -1,
        },
    }
}

fn main() {
    assert_eq!(value(Coin::Penny), 1);
    assert_eq!(value(Coin::Quarter), 25);
    assert_eq!(value(Coin::Dime) + value(Coin::Nickel), 15);

    assert_eq!(classify(0), 0);
    assert_eq!(classify(1), 1);
    assert_eq!(classify(42), 2);
}
