// Test: returning reference to parameter is valid (no dangling)
// expect: val=42

fn identity(x: &i32) -> &i32 {
    x
}

fn main() {
    let a = 42;
    let r = identity(&a);
    println!("val={}", *r);
}
