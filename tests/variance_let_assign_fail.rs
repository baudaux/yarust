// Test: variance — assigning &'b to let r: &'a without 'b: 'a bound
// expect-compile-error: lifetime mismatch: assigning value with lifetime `'b` to binding with lifetime `'a`

fn bad<'a, 'b>(x: &'a i32, y: &'b i32) -> &'a i32 {
    let r: &'a i32 = y;
    r
}

fn main() {}
