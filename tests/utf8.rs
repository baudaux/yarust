// Test: UTF-8 string literals
// expect: Hello, 世界!
// expect: café ☕
// expect: 🦀 Rust

fn main() {
    println!("Hello, 世界!");
    println!("café ☕");
    println!("🦀 Rust");
}
