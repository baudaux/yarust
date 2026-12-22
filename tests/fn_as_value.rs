//@ run-pass
fn main() {
    fn ten() -> i32 { 10 }
    let f = ten;
    assert_eq!(f(), 10);
}
