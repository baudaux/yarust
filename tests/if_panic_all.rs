// expect: 5
fn test(x: i32) -> i32 {
    if x > 0 { x } else { panic!("negative") }
}
fn test2(x: i32) -> i32 {
    if x > 10 { panic!("too big") } else { x }
}
fn main() {
    println!("{}", test(5));
}
