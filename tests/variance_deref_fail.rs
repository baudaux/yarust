//@ check-fail
//@ error-pattern: lifetime mismatch: assigning value with lifetime `'b` to binding with lifetime `'a`
// Test: deref propagates lifetime — *y has lifetime 'b, not 'a

fn bad<'a, 'b>(x: &'a i32, y: &'b &'b i32) -> &'a i32 {
    let r: &'a i32 = *y;
    r
}

fn main() {}
