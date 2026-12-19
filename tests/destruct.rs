// expect: x = 20
// expect: y = 10
// expect: lo = 7
// expect: hi = 42
fn swap(a: i32, b: i32) -> (i32, i32) {
    (b, a)
}

fn min_max(a: i32, b: i32) -> (i32, i32) {
    if a < b { (a, b) } else { (b, a) }
}

fn main() {
    let (x, y) = swap(10, 20);
    println!("x = {}", x);
    println!("y = {}", y);

    let (lo, hi) = min_max(42, 7);
    println!("lo = {}", lo);
    println!("hi = {}", hi);
}
