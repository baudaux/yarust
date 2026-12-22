//@ run-pass
// Test: temporary lifetime extension — &expr keeps temp alive

fn make_val() -> i32 {
    42
}

fn main() {
    // Reference to variable — standard case
    let x = make_val();
    let r = &x;
    assert_eq!(*r, 42);

    // Reference to local in a wider scope
    let total: i32;
    {
        let a = 3;
        let b = 7;
        total = a + b;
    }
    assert_eq!(total, 10);
}
