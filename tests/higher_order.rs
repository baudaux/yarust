//@ run-pass
fn apply(f: impl Fn(i32) -> i32, x: i32) -> i32 {
    f(x)
}

fn apply_twice(f: impl Fn(i32) -> i32, x: i32) -> i32 {
    f(f(x))
}

fn transform(a: i32, b: i32, op: impl Fn(i32, i32) -> i32) -> i32 {
    op(a, b)
}

fn main() {
    let result1 = apply(|x: i32| x * 2, 5);
    assert_eq!(result1, 10);

    let result2 = apply(|x: i32| x * x, 5);
    assert_eq!(result2, 25);

    let result3 = apply_twice(|x: i32| x + 5, 5);
    assert_eq!(result3, 15);

    let result4 = transform(3, 4, |a: i32, b: i32| a + b);
    assert_eq!(result4, 7);
}
