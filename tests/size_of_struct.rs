// expect: 8
// expect: 4
// expect: 12
// expect: 4
struct Point { x: i32, y: i32 }
struct Wrapper(i32);
struct Tri { a: i32, b: i32, c: i32 }
enum Color { Red, Green, Blue }

fn main() {
    println!("{}", std::mem::size_of::<Point>());
    println!("{}", std::mem::size_of::<Wrapper>());
    println!("{}", std::mem::size_of::<Tri>());
    println!("{}", std::mem::size_of::<Color>());
}
