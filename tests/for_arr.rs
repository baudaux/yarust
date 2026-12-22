//@ run-pass
fn main() {
    let data = [10, 20, 30, 40, 50];
    let mut sum = 0;
    for i in 0..data.len() {
        sum = sum + data[i];
    }
    assert_eq!(sum, 150);

    assert_eq!(data[0], 10);
    assert_eq!(data[1], 20);
    assert_eq!(data[2], 30);
    assert_eq!(data[3], 40);
    assert_eq!(data[4], 50);
}
