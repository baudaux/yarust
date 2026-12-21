// expect: 10
fn main() {
    let x: i32 = 10;
    let y: i32 = x;
    assert_eq!(x, y);
    println!("{}", y);
}
