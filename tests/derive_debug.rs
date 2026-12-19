// Test: #[derive(Debug)] — {:?} prints struct fields
// expect: Point { x: 10, y: 20 }

#[derive(Debug)]
struct Point {
    x: i32,
    y: i32,
}

fn main() {
    let p = Point { x: 10, y: 20 };
    println!("{:?}", p);
}
