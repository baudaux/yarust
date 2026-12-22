//@ run-pass
fn main() {
    let mut i: i32 = 0;
    loop {
        if i >= 5 {
            break;
        }
        i = i + 1;
    }
    assert_eq!(i, 5);
}
