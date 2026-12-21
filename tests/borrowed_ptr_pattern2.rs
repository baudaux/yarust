// expect: 42
fn main() {
    let x = 42;
    let r = &x;
    match r {
        &v => println!("{}", v),
    }
}
