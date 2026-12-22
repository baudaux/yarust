//@ run-pass
fn main() {
    let x = if true { 10 } else { 20 };
    assert_eq!(x, 10);
}
