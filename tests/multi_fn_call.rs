// expect: 10
fn ten() -> i32 { return 10; }
fn test_fn() -> i32 {
    fn inner() -> i32 { 10 }
    let rs = inner;
    rs()
}
fn main() {
    println!("{}", test_fn());
}
