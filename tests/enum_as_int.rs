// expect: 23
enum E { A = 0, B = 23 }
fn main() {
    let x = E::B as i32;
    println!("{}", x);
}
