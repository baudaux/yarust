// expect: hi from greet
// expect: done
fn add(a: i32, b: i32) -> i32 {
    a + b
}

fn greet() {
    println!("hi from greet");
}

fn main() {
    greet();
    let result: i32 = add(10, 32);
    println!("done");
}
