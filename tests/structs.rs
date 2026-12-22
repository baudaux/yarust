//@ run-pass
struct Point {
    x: i32,
    y: i32,
}

fn main() {
    let p: Point = Point { x: 10, y: 20 };
    let px: i32 = p.x;
    let py: i32 = p.y;
    assert_eq!(px, 10);
    assert_eq!(py, 20);
}
