// expect: x = 10
// expect: y = 20
struct Point {
    x: i32,
    y: i32,
}

fn main() {
    let p: Point = Point { x: 10, y: 20 };
    let px: i32 = p.x;
    let py: i32 = p.y;
    println!("x = {}", px);
    println!("y = {}", py);
}
