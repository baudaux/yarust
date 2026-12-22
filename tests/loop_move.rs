//@ run-pass
// Test: loop-conditional move precision — Copy types OK in loop

fn main() {
    let mut i = 0;
    while i < 3 {
        i = i + 1;
        // i32 is Copy, so this is fine in a loop
        let x = i;
    }
    assert_eq!(i, 3);
}
