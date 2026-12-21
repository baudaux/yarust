// expect: 7
fn add_or_return(x: i32) -> i32 {
    x + { return x }
}
fn main() {
    println!("{}", add_or_return(7));
}
