//@ run-pass
fn sum_slice(s: &[i32]) -> i32 {
    let mut total = 0;
    let mut i = 0;
    while i < s.len() {
        total = total + s[i];
        i = i + 1;
    }
    total
}

fn main() {
    // Create slice from array
    let arr = [10, 20, 30, 40, 50];
    let s: &[i32] = &arr;

    assert_eq!(s.len(), 5);
    assert_eq!(s[0], 10);
    assert_eq!(s[2], 30);
    assert_eq!(s[4], 50);

    // Iterate over slice
    let mut sum = 0;
    for x in s {
        sum = sum + x;
    }
    assert_eq!(sum, 150);

    // Create slice from Vec
    let v = vec![10, 20, 30];
    let vs = v.as_slice();
    assert_eq!(vs.len(), 3);
    assert_eq!(vs[1], 20);

    // Pass slice to function
    let arr2 = [10, 20, 30];
    let result = sum_slice(&arr2);
    assert_eq!(result, 60);
}
