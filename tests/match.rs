//@ run-pass
fn describe(n: i32) -> i32 {
    match n {
        1 => 10,
        2 => 20,
        3 => 30,
        _ => 0,
    }
}

fn main() {
    assert_eq!(describe(1), 10);
    assert_eq!(describe(2), 20);
    assert_eq!(describe(3), 30);
    assert_eq!(describe(5), 0);
}
