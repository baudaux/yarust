//@ run-pass
struct S;
impl S {
    fn val() -> i32 { 42 }
}
fn main() {
    let _s = S;
    assert_eq!(S::val(), 42);
}
