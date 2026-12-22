//@ run-pass
struct Point {
    x: i32,
    y: i32,
}

fn main() {
    let p: Point = Point { x: 1, y: 2 };
    assert_eq!(p.y, 2);
    p.x = 100;
    p.y = 200;
    assert_eq!(p.y, 200);
}
