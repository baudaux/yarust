//@ run-pass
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
    assert_eq!(p.dist_sq(), 25);

    let q = p.translate(1, 2);
    assert_eq!(q.x, 4);
    assert_eq!(q.y, 6);

    let m = max(p.x, q.y);
    assert_eq!(m, 6);

    // Nested arithmetic
    let result = p.x * q.y + max(10, 20);
    assert_eq!(result, 38);
}
