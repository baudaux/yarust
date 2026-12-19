// Test: call result assigned with bound satisfied — should compile
// expect: 20

fn id<'a>(x: &'a i32) -> &'a i32 { x }

fn ok<'a, 'b: 'a>(x: &'a i32, y: &'b i32) -> &'a i32 {
    let r: &'a i32 = id(y);
    r
}

fn main() {
    let a = 10;
    let b = 20;
    let r = ok(&a, &b);
    println!("{}", *r);
}
