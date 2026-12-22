//@ run-pass
fn main() {
    let mut v: Vec<i32> = Vec::new();
    assert_eq!(v.len(), 0);

    v.push(10);
    v.push(20);
    v.push(30);
    assert_eq!(v.len(), 3);

    assert_eq!(v[0], 10);
    assert_eq!(v[1], 20);
    assert_eq!(v[2], 30);

    let mut sum = 0;
    let mut i = 0;
    while i < v.len() {
        sum = sum + v[i];
        i = i + 1;
    }
    assert_eq!(sum, 60);
}
