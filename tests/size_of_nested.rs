//@ run-pass
struct Point { x: i32, y: i32 }
struct Rect { origin: Point, width: i32, height: i32 }

fn main() {
    assert_eq!(std::mem::size_of::<Point>(), 8);
    assert_eq!(std::mem::size_of::<Rect>(), 16);
}
