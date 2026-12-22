//@ check-fail
//@ error-pattern: `x` does not live long enough
// Test: borrow escaping inner scope — borrowed value does not live long enough

fn main() {
    let r;
    {
        let x = 5;
        r = &x;
    }
    let _ = *r;
}
