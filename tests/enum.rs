//@ run-pass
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
    assert_eq!(color_code(r), 1);
    assert_eq!(color_code(g), 2);
    assert_eq!(color_code(b), 3);
}
