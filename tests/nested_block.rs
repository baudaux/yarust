//@ run-pass
fn main() {
    let x = {
        let a = { 3 };
        let b = { 4 };
        a + b
    };
    assert_eq!(x, 7);
}
