//@ run-pass
fn main() {
    let x = {
        let a = 40;
        let b = 2;
        a + b
    };
    assert_eq!(x, 42);
}
