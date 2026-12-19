// Test: lifetime subtyping — 'b: 'a means 'b outlives 'a
// expect: val=10

fn pick_first<'a, 'b: 'a>(x: &'a i32, y: &'b i32) -> &'a i32 {
    x
}

fn main() {
    let a = 10;
    let b = 20;
    let r = pick_first(&a, &b);
    println!("val={}", *r);
}
