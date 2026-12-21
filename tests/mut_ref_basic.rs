// expect: 15
fn main() {
    let mut x = 10;
    let r = &mut x;
    *r += 5;
    println!("{}", x);
}
