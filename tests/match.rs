// expect: 1 -> 10
// expect: 2 -> 20
// expect: 3 -> 30
// expect: 5 -> 0
fn describe(n: i32) -> i32 {
    match n {
        1 => 10,
        2 => 20,
        3 => 30,
        _ => 0,
    }
}

fn main() {
    println!("1 -> {}", describe(1));
    println!("2 -> {}", describe(2));
    println!("3 -> {}", describe(3));
    println!("5 -> {}", describe(5));
}
