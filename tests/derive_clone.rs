//@ run-pass
// Test: #[derive(Clone)] — clone creates independent copy

#[derive(Clone)]
struct Num {
    val: i32,
}

fn main() {
    let a = Num { val: 10 };
    let b = a.clone();
    assert_eq!(a.val, 10);
    assert_eq!(b.val, 10);
}
