//@ run-pass
fn main() {
    let x = 42;
    let s = x.to_string();
    assert_eq!(s, "42");
}
