//@ run-pass
fn main() {
    let values = vec![1, 2, 3];
    let mut sum = 0;
    values.iter().for_each(|n| {
        sum += *n;
    });
    assert_eq!(sum * 2, 12);
}
