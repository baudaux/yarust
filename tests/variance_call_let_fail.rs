// Test: call result assigned to explicitly typed binding with incompatible lifetime
// expect-compile-error: lifetime mismatch: assigning value with lifetime `'b` to binding with lifetime `'a`

fn id<'a>(x: &'a i32) -> &'a i32 { x }

fn bad<'a, 'b>(x: &'a i32, y: &'b i32) -> &'a i32 {
    let r: &'a i32 = id(y);
    r
}

fn main() {}
