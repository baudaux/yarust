// expect: p1 + p2 = (4, 6)
// expect: p1 - p2 = (-2, -2)
// expect: p1 * 3 = (3, 6)
// expect: p1 == p1: true
// expect: p1 == p2: false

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
    println!("p1 + p2 = ({}, {})", sum.x, sum.y);

    let diff = p1 - p2;
    println!("p1 - p2 = ({}, {})", diff.x, diff.y);

    let scaled = p1 * 3;
    println!("p1 * 3 = ({}, {})", scaled.x, scaled.y);

    if p1 == p1 {
        println!("p1 == p1: true");
    } else {
        println!("p1 == p1: false");
    }

    if p1 == p2 {
        println!("p1 == p2: true");
    } else {
        println!("p1 == p2: false");
    }
}
