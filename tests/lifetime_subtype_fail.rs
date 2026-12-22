//@ check-fail
//@ error-pattern: lifetime mismatch: returning `y` with lifetime `'b` where lifetime `'a` is expected
// Test: returning reference with incompatible lifetime should fail

fn bad<'a, 'b>(x: &'a i32, y: &'b i32) -> &'a i32 {
    y
}

fn main() {}
