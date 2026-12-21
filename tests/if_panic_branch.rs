// expect: 5
fn foo(x: i32) -> i32 {
    if x > 0 { x } else { panic!("negative") }
}
fn main() {
    println!("{}", foo(5));
}
