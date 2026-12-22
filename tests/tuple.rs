//@ run-pass
fn swap(a: i32, b: i32) -> (i32, i32) {
    (b, a)
}

fn main() {
    let t: (i32, i32) = (10, 20);
    assert_eq!(t.0, 10);
    assert_eq!(t.1, 20);

    let s: (i32, i32) = swap(3, 7);
    assert_eq!(s.0, 7);
    assert_eq!(s.1, 3);
}
