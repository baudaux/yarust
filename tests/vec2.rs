//@ run-pass
fn main() {
    let mut v = vec![1, 2, 3, 4, 5];
    assert_eq!(v.len(), 5);

    v.push(6);
    assert_eq!(v.len(), 6);

    let mut total = 0;
    let mut i = 0;
    while i < v.len() {
        total = total + v[i];
        i = i + 1;
    }
    assert_eq!(total, 21);
}
