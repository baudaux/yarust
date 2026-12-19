// expect: dist_sq = 25
// expect: q = (4, 6)
// expect: max = 6
// expect: result = 38
struct Point {
    x: i32,
    y: i32,
}

impl Point {
    fn new(x: i32, y: i32) -> Point {
        Point { x: x, y: y }
    }

    fn dist_sq(&self) -> i32 {
        self.x * self.x + self.y * self.y
    }

    fn translate(&self, dx: i32, dy: i32) -> Point {
        Point { x: self.x + dx, y: self.y + dy }
    }
}

fn max(a: i32, b: i32) -> i32 {
    if a > b { a } else { b }
}

fn main() {
    let p = Point::new(3, 4);
    println!("dist_sq = {}", p.dist_sq());

    let q = p.translate(1, 2);
    println!("q = ({}, {})", q.x, q.y);

    let m = max(p.x, q.y);
    println!("max = {}", m);

    // Nested arithmetic
    let result = p.x * q.y + max(10, 20);
    println!("result = {}", result);
}
