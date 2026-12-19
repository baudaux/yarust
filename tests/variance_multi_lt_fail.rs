// Test: multi-lifetime struct — second field uses wrong lifetime
// expect-compile-error: lifetime mismatch: assigning value with lifetime `'c` to binding with lifetime `'b`

struct Pair<'a, 'b> {
    first: &'a i32,
    second: &'b i32,
}

fn bad<'a, 'b, 'c>(x: &'a i32, y: &'b i32, z: &'c i32) {
    let p: Pair<'a, 'b> = Pair { first: x, second: z };
}

fn main() {}
