//@ run-pass
fn apply(f: impl Fn(i32) -> i32, x: i32) -> i32 {
    f(x)
}

fn fold(n: i32, init: i32, f: impl Fn(i32, i32) -> i32) -> i32 {
    let mut acc = init;
    let mut i = 1;
    while i <= n {
        acc = f(acc, i);
        i = i + 1;
    }
    acc
}

fn main() {
    // Single capture
    let offset = 42;
    let result1 = apply(|x: i32| x + offset, 10);
    assert_eq!(result1, 52);

    // Capture in different context
    let scale = 5;
    let result2 = apply(|x: i32| x * scale, 3);
    assert_eq!(result2, 15);

    // Capture used in fold
    let step = 2;
    let result3 = fold(5, 0, |acc: i32, _i: i32| acc + step);
    assert_eq!(result3, 10);

    // Multiple captures
    let a = 10;
    let b = 20;
    let result4 = apply(|x: i32| x + a + b, 0);
    assert_eq!(result4, 30);
}
