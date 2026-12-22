//@ run-pass
// Test: lifetime subtyping — 'b: 'a means 'b outlives 'a

fn pick_first<'a, 'b: 'a>(x: &'a i32, y: &'b i32) -> &'a i32 {
    x
}

fn main() {
    let a = 10;
    let b = 20;
    let r = pick_first(&a, &b);
    assert_eq!(*r, 10);
}
