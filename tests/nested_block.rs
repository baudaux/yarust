// expect: 7
fn main() {
    let x = {
        let a = { 3 };
        let b = { 4 };
        a + b
    };
    println!("{}", x);
}
