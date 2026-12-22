//@ run-pass
// Test: struct update syntax (functional record update)

struct Point {
    x: i32,
    y: i32,
}

struct Config {
    width: i32,
    height: i32,
    depth: i32,
}

fn main() {
    let p1 = Point { x: 1, y: 2 };
    let p2 = Point { x: 10, ..p1 };
    assert_eq!(p2.x, 10);
    assert_eq!(p2.y, 2);

    let c1 = Config { width: 100, height: 200, depth: 300 };
    let c2 = Config { depth: 50, ..c1 };
    assert_eq!(c2.width, 100);
    assert_eq!(c2.height, 200);
    assert_eq!(c2.depth, 50);

    let c3 = Config { ..c1 };
    assert_eq!(c3.width, 100);
    assert_eq!(c3.height, 200);
    assert_eq!(c3.depth, 300);
}
