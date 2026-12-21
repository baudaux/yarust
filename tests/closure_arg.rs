// expect: 15
fn apply(f: fn(i32) -> i32, x: i32) -> i32 {
    f(x)
}
fn add5(x: i32) -> i32 { x + 5 }
fn main() {
    println!("{}", apply(add5, 10));
}
