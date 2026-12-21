// expect: eq
fn foo() -> i32 { 1 }
fn main() {
    let a = foo;
    let b = foo;
    if a() == b() {
        println!("eq");
    }
}
