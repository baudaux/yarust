// expect: 8
// expect: 16
struct Point { x: i32, y: i32 }
struct Rect { origin: Point, width: i32, height: i32 }

fn main() {
    println!("{}", std::mem::size_of::<Point>());
    println!("{}", std::mem::size_of::<Rect>());
}
