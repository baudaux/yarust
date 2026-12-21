// expect: 42
fn main() {
    let value = Some(42);
    let result = match value {
        Some(n) => n,
        None => 0,
    };
    println!("{}", result);
}
