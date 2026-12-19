// Test: transitive outlives — 'c: 'b, 'b: 'a allows returning &'c as &'a
// expect: val=30

fn pick_third<'a, 'b: 'a, 'c: 'b>(x: &'a i32, y: &'b i32, z: &'c i32) -> &'a i32 {
    z
}

fn main() {
    let a = 10;
    let b = 20;
    let c = 30;
    let r = pick_third(&a, &b, &c);
    println!("val={}", *r);
}
