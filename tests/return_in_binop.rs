// expect: 4
fn add_or_bail(x: i32) -> i32 {
    x + { return x }
}
fn main() {
    println!("{}", add_or_bail(4));
}
