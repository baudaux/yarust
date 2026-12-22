//@ run-pass
fn main() {
    let mut sum1 = 0;
    let v = vec![10, 20, 30];
    for x in v {
        sum1 += x;
    }
    assert_eq!(sum1, 60);

    let mut sum2 = 0;
    let v2 = vec![10, 20, 30];
    for x in v2 {
        sum2 = sum2 + x;
    }
    assert_eq!(sum2, 60);

    let arr = [1, 2, 3];
    let mut count = 0;
    for x in arr {
        count += 1;
    }
    assert_eq!(count, 3);
}
