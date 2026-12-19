// expect: starts_with hello: true
// expect: starts_with world: false
// expect: ends_with world: true
// expect: ends_with hello: false
// expect: contains llo: true
// expect: contains xyz: false
// expect: contains empty: true
// expect: String starts_with: true
// expect: String contains: true

fn main() {
    let s = "hello world";

    if s.starts_with("hello") {
        println!("starts_with hello: true");
    } else {
        println!("starts_with hello: false");
    }

    if s.starts_with("world") {
        println!("starts_with world: true");
    } else {
        println!("starts_with world: false");
    }

    if s.ends_with("world") {
        println!("ends_with world: true");
    } else {
        println!("ends_with world: false");
    }

    if s.ends_with("hello") {
        println!("ends_with hello: true");
    } else {
        println!("ends_with hello: false");
    }

    if s.contains("llo") {
        println!("contains llo: true");
    } else {
        println!("contains llo: false");
    }

    if s.contains("xyz") {
        println!("contains xyz: true");
    } else {
        println!("contains xyz: false");
    }

    if s.contains("") {
        println!("contains empty: true");
    } else {
        println!("contains empty: false");
    }

    let owned = String::from("hello world");
    if owned.starts_with("hello") {
        println!("String starts_with: true");
    }
    if owned.contains("world") {
        println!("String contains: true");
    }
}
