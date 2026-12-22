//@ run-pass
fn main() {
    let values = vec![1, 2, 3];
    let mut sum = 0;
    for value in values.iter() {
        sum += *value;
    }
    assert_eq!(sum, 6);
}
