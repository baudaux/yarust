//@ run-pass
fn main() {
    let a: [i32; 5] = [10, 20, 30, 40, 50];
    assert_eq!(a[0], 10);
    assert_eq!(a[2], 30);
    assert_eq!(a[4], 50);

    let mut b: [i32; 3] = [0; 3];
    b[0] = 100;
    b[1] = 200;
    b[2] = 300;
    assert_eq!(b[1], 200);

    let mut sum: i32 = 0;
    for i in 0..5 {
        sum += a[i];
    }
    assert_eq!(sum, 150);
}
