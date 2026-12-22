//@ run-pass
fn main() {
    let s = "hello world";

    assert!(s.starts_with("hello"));
    assert!(!s.starts_with("world"));
    assert!(s.ends_with("world"));
    assert!(!s.ends_with("hello"));
    assert!(s.contains("llo"));
    assert!(!s.contains("xyz"));
    assert!(s.contains(""));

    let owned = String::from("hello world");
    assert!(owned.starts_with("hello"));
    assert!(owned.contains("world"));
}
