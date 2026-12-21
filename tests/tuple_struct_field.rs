// expect: 99
struct Wrapper(i32);

fn main() {
    let w = Wrapper(99);
    println!("{}", w.0);
}
