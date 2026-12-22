//@ run-pass
fn main() {
    let add = |a: i32, b: i32| a + b;
    let double = |x: i32| x * 2;
    let square = |x: i32| x * x;

    assert_eq!(add(3, 4), 7);
    assert_eq!(double(5), 10);
    assert_eq!(square(6), 36);

    // Closure capturing outer variable
    let offset = 100;
    let add_offset = |x: i32| x + offset;
    assert_eq!(add_offset(42), 142);

    // Nested closure calls
    assert_eq!(double(add(2, 3)), 10);
}
