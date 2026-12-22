//@ run-pass
fn main() {
    let mut stack = vec![1, 2, 3];
    let mut sum = 0;
    while let Some(top) = stack.pop() {
        sum += top;
    }
    assert_eq!(sum, 6);
}
