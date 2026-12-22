//@ run-pass
fn sum_boxed(a: Box<i32>, b: Box<i32>, c: Box<i32>) -> i32 {
    *a + *b + *c
}

struct Point {
    x: i32,
    y: i32,
}

fn main() {
    // Basic Box::new and deref
    let b = Box::new(42);
    assert_eq!(*b, 42);
    assert_eq!(*b, 42);

    // Mutation through box
    let mut b2 = Box::new(50);
    *b2 = 100;
    assert_eq!(*b2, 100);

    // Pass Box to function
    let x = Box::new(10);
    let y = Box::new(20);
    assert_eq!(sum_boxed(x, y, Box::new(0)), 30);

    // Box a struct
    let p = Box::new(Point { x: 3, y: 4 });
    assert_eq!(p.x, 3);
    assert_eq!(p.y, 4);
}
