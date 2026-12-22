//@ run-pass
fn double(x: i32) -> i32 { x * 2 }
fn apply(f: fn(i32) -> i32, v: i32) -> i32 { f(v) }
fn main() {
    assert_eq!(apply(double, 10), 20);
}
