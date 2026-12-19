// Test: #[derive(Copy)] makes struct Copy — no use-after-move
// expect: p2 = 10, 20
// expect: p1 = 10, 20

#[derive(Copy, Clone)]
struct Point {
    x: i32,
    y: i32,
}

fn consume_point(p: Point) {
    println!("p2 = {}, {}", p.x, p.y);
}

fn main() {
    let p = Point { x: 10, y: 20 };
    consume_point(p);       // p is copied, not moved
    println!("p1 = {}, {}", p.x, p.y);  // OK because Point is Copy
}
