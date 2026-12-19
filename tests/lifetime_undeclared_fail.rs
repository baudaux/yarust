// Test: using undeclared lifetime in function signature should fail
// expect-compile-error: use of undeclared lifetime name `'b`

fn bad<'a>(x: &'a i32) -> &'b i32 {
    x
}

fn main() {}
