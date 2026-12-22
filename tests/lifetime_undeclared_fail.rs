//@ check-fail
//@ error-pattern: use of undeclared lifetime name `'b`
// Test: using undeclared lifetime in function signature should fail

fn bad<'a>(x: &'a i32) -> &'b i32 {
    x
}

fn main() {}
