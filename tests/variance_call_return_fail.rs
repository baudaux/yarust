// Test: variance — returning call result with wrong lifetime
// expect-compile-error: lifetime mismatch: call returns value with lifetime `'b` where lifetime `'a` is expected

fn id<'a>(x: &'a i32) -> &'a i32 { x }

fn bad<'a, 'b>(x: &'a i32, y: &'b i32) -> &'a i32 {
    id(y)
}

fn main() {}
