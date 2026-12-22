//@ run-pass
const MAX: i32 = 100;
const PI_APPROX: i32 = 3;

fn clamp(x: i32) -> i32 {
    if x > MAX {
        return MAX;
    }
    x
}

fn main() {
    assert_eq!(MAX, 100);
    assert_eq!(clamp(50), 50);
    assert_eq!(clamp(200), 100);
    assert_eq!(PI_APPROX, 3);
}
