//@ run-pass
fn double(x: i32) -> i32 {
    x * 2
}

fn main() {
    let x = 42;
    let y = double(x);
    let name = "world";
    let flag = true;
    assert_eq!(x, 42);
    assert_eq!(y, 84);
    assert_eq!(name, "world");
    assert!(flag);
}
