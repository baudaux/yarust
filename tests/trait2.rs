//@ run-pass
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
    assert_eq!(v.add(3), 5);

    let v2 = Val { n: 10 };
    assert_eq!(v2.sub(4), 6);

    let p = Point::new(3, 7);
    assert_eq!(p.x, 3);
    assert_eq!(p.y, 7);

    let o = Point::origin();
    assert_eq!(o.x, 0);
    assert_eq!(o.y, 0);
}
