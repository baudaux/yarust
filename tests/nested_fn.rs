//@ run-pass
fn main() {
    fn ten() -> i32 { 10 }
    assert_eq!(ten(), 10);
}
