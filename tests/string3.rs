//@ run-pass
fn main() {
    let mut s = String::new();
    assert_eq!(s.len(), 0);

    s.push_str("hello");
    assert_eq!(s, "hello");
    assert_eq!(s.len(), 5);

    s.push_str(" world!");
    assert_eq!(s, "hello world!");
    assert_eq!(s.len(), 12);
}
