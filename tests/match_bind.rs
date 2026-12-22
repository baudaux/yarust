//@ run-pass
fn describe(n: i32) -> i32 {
    match n {
        0 => 0,
        x => x * 10,
    }
}

fn main() {
    assert_eq!(describe(0), 0);
    assert_eq!(describe(5), 50);
    assert_eq!(describe(3), 30);
}
