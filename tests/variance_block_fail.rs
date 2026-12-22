//@ check-fail
//@ error-pattern: lifetime mismatch: assigning value with lifetime `'b` to binding with lifetime `'a`
// Test: block expression propagates tail lifetime

fn bad<'a, 'b>(x: &'a i32, y: &'b i32) -> &'a i32 {
    let r: &'a i32 = { y };
    r
}

fn main() {}
