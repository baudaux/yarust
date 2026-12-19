// expect: red = 1
// expect: green = 2
// expect: blue = 3
enum Color {
    Red,
    Green,
    Blue,
}

fn color_code(c: Color) -> i32 {
    match c {
        Color::Red => 1,
        Color::Green => 2,
        Color::Blue => 3,
        _ => 0,
    }
}

fn main() {
    let r: Color = Color::Red;
    let g: Color = Color::Green;
    let b: Color = Color::Blue;
    println!("red = {}", color_code(r));
    println!("green = {}", color_code(g));
    println!("blue = {}", color_code(b));
}
