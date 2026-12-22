//@ run-pass
fn main() {
    let a = "hello";
    let b = "hello";
    let c = "world";

    assert!(a == b);
    assert!(!(a == c));
    assert!(a != c);

    let greeting = "hello";
    assert!(greeting == "hello");

    let e1 = "";
    let e2 = "";
    assert!(e1 == e2);

    let s1 = String::from("test");
    let s2 = String::from("test");
    assert!(s1 == s2);
}
