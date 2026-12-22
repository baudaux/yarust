//@ run-pass
// Test: borrow within inner scope — does not escape (OK)

fn main() {
    let x = 5;
    {
        let r = &x;
        assert_eq!(*r, 5);
    }
}
