// expect: describe(0) = 0
// expect: describe(5) = 50
// expect: describe(3) = 30
fn describe(n: i32) -> i32 {
    match n {
        0 => 0,
        x => x * 10,
    }
}

fn main() {
    println!("describe(0) = {}", describe(0));
    println!("describe(5) = {}", describe(5));
    println!("describe(3) = {}", describe(3));
}
