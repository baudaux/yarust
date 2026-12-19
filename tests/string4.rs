// expect: hello world
// expect: len = 11
// expect: empty: false
// expect: new empty: true
// expect: greeting: hello world

fn main() {
    let mut s = String::from("hello");
    s.push_str(" world");
    println!("{}", s);
    println!("len = {}", s.len());

    if s.is_empty() {
        println!("empty: true");
    } else {
        println!("empty: false");
    }

    let empty = String::new();
    if empty.is_empty() {
        println!("new empty: true");
    }

    let greeting = String::from("hello world");
    println!("greeting: {}", greeting);
}
