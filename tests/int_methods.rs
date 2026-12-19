// expect: abs(-5) = 5
// expect: abs(3) = 3
// expect: min(3, 7) = 3
// expect: max(3, 7) = 7
// expect: pow(2, 10) = 1024
// expect: chain: 5

fn main() {
    let x = -5;
    println!("abs(-5) = {}", x.abs());
    println!("abs(3) = {}", 3.abs());

    println!("min(3, 7) = {}", 3.min(7));
    println!("max(3, 7) = {}", 3.max(7));
    println!("pow(2, 10) = {}", 2.pow(10));

    // Chained
    let a = -5;
    println!("chain: {}", a.abs().min(10));
}
