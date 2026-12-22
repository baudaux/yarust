//@ run-pass
// Test: enum variants with struct-like (named field) data

enum Shape {
    Circle { radius: i32 },
    Rect { w: i32, h: i32 },
}

fn area(s: Shape) -> i32 {
    match s {
        Shape::Circle { radius: r } => r * r * 3,
        Shape::Rect { w, h } => w * h,
    }
}

fn main() {
    let c = Shape::Circle { radius: 5 };
    assert_eq!(area(c), 75);

    let r = Shape::Rect { w: 4, h: 6 };
    assert_eq!(area(r), 24);
}
