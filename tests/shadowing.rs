//@ run-pass
// Test: variable shadowing

fn main() {
    let x = 5;
    assert_eq!(x, 5);

    let x = x + 1;
    assert_eq!(x, 6);

    let x = x * 2;
    assert_eq!(x, 12);

    // Shadow with different type
    let y = 42;
    assert_eq!(y, 42);

    // Shadowing in block
    let z = 1;
    {
        let z = z + 10;
        assert_eq!(z, 11);
    }
    assert_eq!(z, 1);
}
