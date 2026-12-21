// expect: 42
struct S;
impl S {
    fn val() -> i32 { 42 }
}
fn main() {
    let _s = S;
    println!("{}", S::val());
}
