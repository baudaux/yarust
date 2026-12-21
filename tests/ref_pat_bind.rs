// expect: 7
fn main() {
    let a = 3;
    let b = 4;
    let (&x, &y) = (&a, &b);
    println!("{}", x + y);
}
