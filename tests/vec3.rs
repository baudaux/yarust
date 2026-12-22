//@ run-pass
fn main() {
    let mut v = vec![10, 20, 30];

    let mut sum = 0;
    while let Some(val) = v.pop() {
        sum += val;
    }
    assert_eq!(sum, 60);

    let mut is_none = false;
    match v.pop() {
        Some(n) => {}
        None => is_none = true,
    }
    assert!(is_none);
    assert!(v.is_empty());
}
