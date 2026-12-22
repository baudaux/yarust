//@ run-pass
fn add(a: i32, b: i32) -> i32 {
    a + b
}

fn main() {
    let result: i32 = add(10, 32);
    assert_eq!(result, 42);
}
