//@ run-pass
// Test: #[derive(Copy)] makes struct Copy — no use-after-move

#[derive(Copy, Clone)]
struct Point {
    x: i32,
    y: i32,
}

fn consume_point(p: Point) -> i32 {
    p.x + p.y
}

fn main() {
    let p = Point { x: 10, y: 20 };
    assert_eq!(consume_point(p), 30);
    assert_eq!(p.x, 10);  // OK because Point is Copy
    assert_eq!(p.y, 20);
}
