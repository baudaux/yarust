//@ run-pass
fn main() {
    let s: &str = "hello world";
    assert_eq!(s, "hello world");
    let name: &str = "Rust";
    assert_eq!(name, "Rust");
}
