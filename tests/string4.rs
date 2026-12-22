//@ run-pass
fn main() {
    let mut s = String::from("hello");
    s.push_str(" world");
    assert_eq!(s, "hello world");
    assert_eq!(s.len(), 11);
    assert!(!s.is_empty());

    let empty = String::new();
    assert!(empty.is_empty());
}
