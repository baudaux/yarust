//@ run-pass
fn greet(name: &str) -> &str {
    name
}

fn main() {
    assert_eq!(greet("world"), "world");
    assert_eq!(greet("Rust"), "Rust");
}
