//@ run-pass
fn main() {
    let a = [1, 2, 3];
    let b = [1, 2, 3];
    let mut eq = true;
    let mut i = 0;
    while i < 3 {
        if a[i] != b[i] {
            eq = false;
        }
        i += 1;
    }
    assert!(eq);
}
