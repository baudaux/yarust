// expect: 23
enum Color { Red = 23, Green = 42, Blue = 99 }
fn main() {
    let c = Color::Red;
    let n: i32 = unsafe { std::mem::transmute(c) };
    println!("{}", n);
}
