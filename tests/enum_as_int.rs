//@ run-pass
enum E { A = 0, B = 23 }
fn main() {
    let x = E::B as i32;
    assert_eq!(x, 23);
}
