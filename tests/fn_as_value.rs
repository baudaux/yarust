// expect: 10
fn main() {
    fn ten() -> i32 { 10 }
    let f = ten;
    println!("{}", f());
}
