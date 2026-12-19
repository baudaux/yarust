// expect: area of rect = 50
// expect: area of square = 25
// expect: perimeter of rect = 30
// expect: perimeter of square = 20
// expect: desc: rectangle
// expect: desc: square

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

    println!("area of rect = {}", r.area());
    println!("area of square = {}", s.area());
    println!("perimeter of rect = {}", r.perimeter());
    println!("perimeter of square = {}", s.perimeter());
    println!("desc: {}", r.describe());
    println!("desc: {}", s.describe());
}
