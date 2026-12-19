// Test: outlives bound allows returning shorter-lived ref from longer-lived input
// expect: val=20

fn pick_second<'a, 'b: 'a>(x: &'a i32, y: &'b i32) -> &'a i32 {
    y
}

fn main() {
    let a = 10;
    let b = 20;
    let r = pick_second(&a, &b);
    println!("val={}", *r);
}
