// expect: hello world
// expect: language: Rust
fn main() {
    let s: &str = "hello world";
    println!("{}", s);
    let name: &str = "Rust";
    println!("language: {}", name);
}
