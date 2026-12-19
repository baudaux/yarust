// expect: -5
// expect: -10
// expect: -15
// expect: abs(-7) = 7
// expect: abs(3) = 3
// expect: d = 1
fn abs(x: i32) -> i32 {
    if x < 0 { -x } else { x }
}

fn main() {
    let a = -5;
    let b = -10;
    println!("{}", a);
    println!("{}", b);
    println!("{}", a + b);
    println!("abs(-7) = {}", abs(-7));
    println!("abs(3) = {}", abs(3));

    let c = -1;
    let d = c * -1;
    println!("d = {}", d);
}
