// expect: 3
struct Wrapper(i32);
fn main() {
    let mut w = Wrapper(1);
    w.0 += 2;
    println!("{}", w.0);
}
