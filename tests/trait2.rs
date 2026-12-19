// expect: 2 + 3 = 5
// expect: 10 - 4 = 6
// expect: p = (3, 7)
// expect: origin = (0, 0)

trait Addable {
    fn add(&self, other: i32) -> i32;
}

trait Subtractable {
    fn sub(&self, other: i32) -> i32;
}

struct Val {
    n: i32,
}

impl Addable for Val {
    fn add(&self, other: i32) -> i32 {
        self.n + other
    }
}

impl Subtractable for Val {
    fn sub(&self, other: i32) -> i32 {
        self.n - other
    }
}

struct Point {
    x: i32,
    y: i32,
}

impl Point {
    fn new(x: i32, y: i32) -> Point {
        Point { x: x, y: y }
    }

    fn origin() -> Point {
        Point { x: 0, y: 0 }
    }
}

fn main() {
    let v = Val { n: 2 };
    println!("2 + 3 = {}", v.add(3));

    let v2 = Val { n: 10 };
    println!("10 - 4 = {}", v2.sub(4));

    let p = Point::new(3, 7);
    println!("p = ({}, {})", p.x, p.y);

    let o = Point::origin();
    println!("origin = ({}, {})", o.x, o.y);
}
