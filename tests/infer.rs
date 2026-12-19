// expect: x = 42
// expect: y = 84
// expect: hello, world
// expect: flag is true
fn double(x: i32) -> i32 {
    x * 2
}

fn main() {
    let x = 42;
    let y = double(x);
    let name = "world";
    let flag = true;
    println!("x = {}", x);
    println!("y = {}", y);
    println!("hello, {}", name);
    if flag {
        println!("flag is true");
    }
}
