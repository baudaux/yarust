// Test: struct containing another struct
// expect: 3
// expect: 7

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
    println!("{}", r.origin.x);
    println!("{}", r.origin.y);
}
