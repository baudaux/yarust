// Test: outlives bound via where clause
// expect: val=20

fn pick<'a, 'b>(x: &'a i32, y: &'b i32) -> &'a i32 where 'b: 'a {
    y
}

fn main() {
    let a = 10;
    let b = 20;
    let r = pick(&a, &b);
    println!("val={}", *r);
}
