// expect: all assertions passed!
fn add(a: i32, b: i32) -> i32 {
    a + b
}

fn main() {
    assert!(1 + 1 == 2);
    assert!(10 > 5);
    assert_eq!(add(3, 4), 7);
    assert_eq!(2 * 3, 6);

    let x = 42;
    assert!(x == 42);
    assert_eq!(x, 42);

    println!("all assertions passed!");
}
