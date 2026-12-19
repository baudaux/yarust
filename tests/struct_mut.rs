// expect: before: 1 2
// expect: after: 100 200
struct Point {
    x: i32,
    y: i32,
}

fn main() {
    let p: Point = Point { x: 1, y: 2 };
    println!("before: {} {}", p.x, p.y);
    p.x = 100;
    p.y = 200;
    println!("after: {} {}", p.x, p.y);
}
