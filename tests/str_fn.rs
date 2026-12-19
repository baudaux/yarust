// expect: hello, world
// expect: hello, Rust
fn greet(name: &str) {
    println!("hello, {}", name);
}

fn main() {
    greet("world");
    greet("Rust");
}
