// expect: color: green
// expect: got 42!
// expect: not 99
enum Color {
    Red,
    Green,
    Blue,
}

fn describe(c: Color) -> &str {
    if let Color::Red = c {
        "red"
    } else if let Color::Green = c {
        "green"
    } else {
        "blue"
    }
}

fn main() {
    let c: Color = Color::Green;
    println!("color: {}", describe(c));

    let val: i32 = 42;
    if let 42 = val {
        println!("got 42!");
    } else {
        println!("not 42");
    }

    if let 99 = val {
        println!("got 99!");
    } else {
        println!("not 99");
    }
}
