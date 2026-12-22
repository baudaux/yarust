//@ run-pass
// Test: NLL — shared borrow dead before mutable push (OK)

fn main() {
    let mut v = Vec::new();
    v.push(1);
    let len = v.len();
    assert_eq!(len, 1);
    v.push(2);
}
