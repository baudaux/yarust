//@ run-pass
fn main() {
    let mut sum: i32 = 0;
    for i in 0..5 {
        sum += i;
    }
    assert_eq!(sum, 10);

    let mut sum2: i32 = 0;
    for i in 1..=10 {
        sum2 += i;
    }
    assert_eq!(sum2, 55);

    let mut count: i32 = 0;
    for i in 0..3 {
        count += 1;
    }
    assert_eq!(count, 3);
}
