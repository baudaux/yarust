// expect: boxed = 42
// expect: deref = 42
// expect: after set = 100
// expect: sum = 30
// expect: p.x = 3, p.y = 4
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
    println!("boxed = {}", b);
    println!("deref = {}", *b);

    // Mutation through box
    let mut b2 = Box::new(50);
    *b2 = 100;
    println!("after set = {}", *b2);

    // Pass Box to function
    let x = Box::new(10);
    let y = Box::new(20);
    println!("sum = {}", sum_boxed(x, y, Box::new(0)));

    // Box a struct
    let p = Box::new(Point { x: 3, y: 4 });
    println!("p.x = {}, p.y = {}", p.x, p.y);
}
