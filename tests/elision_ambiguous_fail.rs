//@ check-fail
//@ error-pattern: missing lifetime specifier: this function's return type contains a borrowed reference, but the signature has multiple input references
// Test: ambiguous lifetime elision — two ref inputs, ref output, no annotations

fn longest(x: &i32, y: &i32) -> &i32 {
    x
}

fn main() {}
