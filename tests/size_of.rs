// expect: 4 1 8
fn main() {
    let a = std::mem::size_of::<i32>();
    let b = std::mem::size_of::<u8>();
    let c = std::mem::size_of::<f64>();
    println!("{} {} {}", a, b, c);
}
