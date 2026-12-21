// expect: ok
fn test(x: i32) -> i32 { x + 1 }
fn main() {
    let f = test;
    let r = f(41);
    if r == 42 {
        println!("ok");
    }
}
