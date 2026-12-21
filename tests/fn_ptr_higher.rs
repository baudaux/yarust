// expect: 20
fn double(x: i32) -> i32 { x * 2 }
fn apply(f: fn(i32) -> i32, v: i32) -> i32 { f(v) }
fn main() {
    println!("{}", apply(double, 10));
}
