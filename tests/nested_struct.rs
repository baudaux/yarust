//@ run-pass
// Test: struct containing another struct

struct Point {
    x: i32,
    y: i32,
}

struct Rect {
    origin: Point,
    width: i32,
    height: i32,
}

fn main() {
    let r = Rect {
        origin: Point { x: 3, y: 7 },
        width: 10,
        height: 5,
    };
    assert_eq!(r.origin.x, 3);
    assert_eq!(r.origin.y, 7);
}
