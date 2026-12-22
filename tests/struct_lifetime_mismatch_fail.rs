//@ check-fail
//@ error-pattern: lifetime mismatch: returning `x` with lifetime `'a` where lifetime `'b` is expected
// Test: returning struct with wrong lifetime — Ref<'b> but field has lifetime 'a

struct Ref<'a> {
    r: &'a i32,
}

fn wrong<'a, 'b>(x: &'a i32, y: &'b i32) -> Ref<'b> {
    Ref { r: x }
}

fn main() {}
