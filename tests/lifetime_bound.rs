// Test: lifetime bound on generic type in where clause parses correctly
// expect: val=10

fn identity<'a>(x: &'a i32) -> &'a i32 where i32: 'a {
    x
}

fn main() {
    let x = 10;
    let r = identity(&x);
    println!("val={}", *r);
}
