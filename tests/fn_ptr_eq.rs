// expect: same
fn foo() -> i32 { 1 }
fn bar() -> i32 { 2 }
fn main() {
    let a = foo;
    let b = foo;
    if a() == b() {
        println!("same");
    } else {
        println!("diff");
    }
}
