// expect: 7
fn foo(x: i32) -> i32 {
    let y = if x > 0 {
        let a = x + 2;
        a
    } else {
        0
    };
    y
}
fn main() {
    println!("{}", foo(5));
}
