//@ run-pass
trait Shape {
    fn area(&self) -> i32;
    fn perimeter(&self) -> i32;
    fn describe(&self) -> &str;
}

struct Rect {
    w: i32,
    h: i32,
}

struct Square {
    side: i32,
}

impl Shape for Rect {
    fn area(&self) -> i32 {
        self.w * self.h
    }

    fn perimeter(&self) -> i32 {
        2 * (self.w + self.h)
    }

    fn describe(&self) -> &str {
        "rectangle"
    }
}

impl Shape for Square {
    fn area(&self) -> i32 {
        self.side * self.side
    }

    fn perimeter(&self) -> i32 {
        4 * self.side
    }

    fn describe(&self) -> &str {
        "square"
    }
}

fn main() {
    let r = Rect { w: 10, h: 5 };
    let s = Square { side: 5 };

    assert_eq!(r.area(), 50);
    assert_eq!(s.area(), 25);
    assert_eq!(r.perimeter(), 30);
    assert_eq!(s.perimeter(), 20);
    assert_eq!(r.describe(), "rectangle");
    assert_eq!(s.describe(), "square");
}
