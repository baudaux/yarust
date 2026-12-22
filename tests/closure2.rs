//@ run-pass
fn main() {
    // Multi-statement closure with block body
    let classify = |x: i32| {
        if x > 0 {
            1
        } else if x < 0 {
            -1
        } else {
            0
        }
    };

    assert_eq!(classify(5), 1);
    assert_eq!(classify(-3), -1);
    assert_eq!(classify(0), 0);

    // Closure used in a loop
    let square = |n: i32| n * n;
    let mut sum = 0;
    let mut i = 1;
    while i <= 5 {
        sum = sum + square(i);
        i = i + 1;
    }
    assert_eq!(sum, 55);

    // Chained closures
    let add1 = |x: i32| x + 1;
    let mul3 = |x: i32| x * 3;
    assert_eq!(mul3(add1(4)), 15);
}
