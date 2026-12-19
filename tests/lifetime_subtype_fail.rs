// Test: returning reference with incompatible lifetime should fail
// expect-compile-error: lifetime mismatch: returning `y` with lifetime `'b` where lifetime `'a` is expected

fn bad<'a, 'b>(x: &'a i32, y: &'b i32) -> &'a i32 {
    y
}

fn main() {}
