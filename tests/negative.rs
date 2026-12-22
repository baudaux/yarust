//@ run-pass
fn abs(x: i32) -> i32 {
    if x < 0 { -x } else { x }
}

fn main() {
    let a = -5;
    let b = -10;
    assert_eq!(a, -5);
    assert_eq!(b, -10);
    assert_eq!(a + b, -15);
    assert_eq!(abs(-7), 7);
    assert_eq!(abs(3), 3);

    let c = -1;
    let d = c * -1;
    assert_eq!(d, 1);
}
