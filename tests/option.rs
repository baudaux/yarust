// expect: got 42
// expect: nothing
// expect: has value: true
// expect: no value

enum Option {
    None,
    Some(i32),
}

fn main() {
    let a = Some(42);
    let b = None;

    match a {
        Some(x) => println!("got {}", x),
        None => println!("nothing"),
    }

    match b {
        Some(x) => println!("got {}", x),
        None => println!("nothing"),
    }

    if let Some(v) = a {
        println!("has value: true");
    } else {
        println!("no value");
    }

    if let Some(v) = b {
        println!("has value: true");
    } else {
        println!("no value");
    }
}
