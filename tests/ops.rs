//@ run-pass
struct Point {
    x: i32,
    y: i32,
}

impl Point {
    fn new(x: i32, y: i32) -> Point {
        Point { x, y }
    }
}

impl Add for Point {
    fn add(self, rhs: Point) -> Point {
        Point { x: self.x + rhs.x, y: self.y + rhs.y }
    }
}

impl Sub for Point {
    fn sub(self, rhs: Point) -> Point {
        Point { x: self.x - rhs.x, y: self.y - rhs.y }
    }
}

impl Mul for Point {
    fn mul(self, rhs: i32) -> Point {
        Point { x: self.x * rhs, y: self.y * rhs }
    }
}

impl PartialEq for Point {
    fn eq(self, rhs: Point) -> bool {
        self.x == rhs.x && self.y == rhs.y
    }
}

fn main() {
    let p1 = Point::new(1, 2);
    let p2 = Point::new(3, 4);

    let sum = p1 + p2;
    assert_eq!(sum.x, 4);
    assert_eq!(sum.y, 6);

    let diff = p1 - p2;
    assert_eq!(diff.x, -2);
    assert_eq!(diff.y, -2);

    let scaled = p1 * 3;
    assert_eq!(scaled.x, 3);
    assert_eq!(scaled.y, 6);

    assert!(p1 == p1);
    assert!(!(p1 == p2));
}
