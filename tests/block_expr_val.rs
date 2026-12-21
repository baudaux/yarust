// expect: 42
fn main() {
    let x = {
        let a = 40;
        let b = 2;
        a + b
    };
    println!("{}", x);
}
