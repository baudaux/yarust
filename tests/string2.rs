// expect: hello
// expect: len = 5
// expect: hello world
// expect: len = 11
fn main() {
    let mut s = String::from("hello");
    println!("{}", s);
    println!("len = {}", s.len());
    s.push_str(" world");
    println!("{}", s);
    println!("len = {}", s.len());
}
