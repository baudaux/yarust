// expect: hello world
// expect: x = 42
// expect: 3 + 4 = 7
// expect: len = 9

fn main() {
    let s = format!("hello world");
    println!("{}", s);

    let x = 42;
    let msg = format!("x = {}", x);
    println!("{}", msg);

    let a = 3;
    let b = 4;
    let result = format!("{} + {} = {}", a, b, a + b);
    println!("{}", result);

    println!("len = {}", result.len());
}
