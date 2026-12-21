// expect: ok
struct A;
struct B;
struct C { a: i32, b: i32 }
fn main() {
    let _a = A;
    let _b = B;
    println!("ok");
}
