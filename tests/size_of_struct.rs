//@ run-pass
struct Point { x: i32, y: i32 }
struct Wrapper(i32);
struct Tri { a: i32, b: i32, c: i32 }
enum Color { Red, Green, Blue }

fn main() {
    assert_eq!(std::mem::size_of::<Point>(), 8);
    assert_eq!(std::mem::size_of::<Wrapper>(), 4);
    assert_eq!(std::mem::size_of::<Tri>(), 12);
    assert_eq!(std::mem::size_of::<Color>(), 4);
}
