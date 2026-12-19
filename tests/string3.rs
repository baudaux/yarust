// expect: empty len = 0
// expect: after push = hello
// expect: after push len = 5
// expect: built = hello world!
// expect: built len = 12
fn main() {
    let mut s = String::new();
    println!("empty len = {}", s.len());

    s.push_str("hello");
    println!("after push = {}", s);
    println!("after push len = {}", s.len());

    s.push_str(" world!");
    println!("built = {}", s);
    println!("built len = {}", s.len());
}
