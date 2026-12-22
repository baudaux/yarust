//@ run-pass
fn main() {
    let mut x: i32 = 10;
    x += 5;
    assert_eq!(x, 15);
    x -= 3;
    assert_eq!(x, 12);
    x *= 2;
    assert_eq!(x, 24);

    let mut sum: i32 = 0;
    let mut i: i32 = 1;
    while i <= 5 {
        sum += i;
        i += 1;
    }
    assert_eq!(sum, 15);
}
