// expect: a = 6
// expect: b = 99
fn early_return(x: i32) -> i32 {
    if x > 10 {
        return 99;
    }
    x + 1
}

fn main() {
    let a: i32 = early_return(5);
    let b: i32 = early_return(20);
    println!("a = {}", a);
    println!("b = {}", b);
}
