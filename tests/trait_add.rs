// expect: 65
use std::ops::Add;
fn main() {
    let x = 23i32;
    let y = 42i32;
    let z = Add::add(&x, &y);
    println!("{}", z);
}
