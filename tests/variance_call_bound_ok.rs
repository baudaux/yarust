//@ run-pass
// Test: variance — call-site with bound satisfied is OK

fn pick<'a, 'b: 'a>(x: &'a i32, y: &'b i32) -> &'a i32 { x }

fn main() {
    let a = 10;
    let b = 20;
    let r = pick(&a, &b);
    assert_eq!(*r, 10);
}
