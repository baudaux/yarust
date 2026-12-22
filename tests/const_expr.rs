//@ run-pass
// Test: const declarations and expressions

const MAX: i32 = 100;
const MIN: i32 = 0;
const RANGE: i32 = MAX - MIN;

fn clamp(x: i32) -> i32 {
    if x < MIN {
        MIN
    } else if x > MAX {
        MAX
    } else {
        x
    }
}

fn main() {
    assert_eq!(MAX, 100);
    assert_eq!(MIN, 0);
    assert_eq!(RANGE, 100);

    assert_eq!(clamp(-5), 0);
    assert_eq!(clamp(50), 50);
    assert_eq!(clamp(200), 100);
}
