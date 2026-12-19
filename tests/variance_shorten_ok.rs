// Test: variance — shortening covariant ref with 'b: 'a bound is OK
// expect: 20

fn ok<'a, 'b: 'a>(x: &'a i32, y: &'b i32) -> &'a i32 {
    let r: &'a i32 = y;
    r
}

fn main() {
    let a = 10;
    let b = 20;
    let r = ok(&a, &b);
    println!("{}", *r);
}
