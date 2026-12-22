//@ run-pass
enum Shape {
    Circle,
    Square,
    Triangle,
}

struct Dims {
    w: i32,
    h: i32,
}

impl Dims {
    fn new(w: i32, h: i32) -> Dims {
        Dims { w: w, h: h }
    }

    fn area(&self) -> i32 {
        self.w * self.h
    }
}

fn shape_name(s: Shape) -> &str {
    match s {
        Shape::Circle => "circle",
        Shape::Square => "square",
        Shape::Triangle => "triangle",
        _ => "unknown",
    }
}

fn main() {
    let d: Dims = Dims::new(8, 5);
    assert_eq!(d.area(), 40);

    let s: Shape = Shape::Triangle;
    assert_eq!(shape_name(s), "triangle");

    let mut total: i32 = 0;
    let mut i: i32 = 0;
    loop {
        if i >= 3 {
            break;
        }
        total += d.area();
        i += 1;
    }
    assert_eq!(total, 120);
}
