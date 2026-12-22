//@ run-pass
fn fib(n: i32) -> i32 {
    if n <= 1 {
        n
    } else {
        fib(n - 1) + fib(n - 2)
    }
}

fn main() {
    let result: i32 = fib(10);
    assert_eq!(result, 55);
}
