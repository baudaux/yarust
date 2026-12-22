//@ run-pass
// Test: assign through mutable reference dereference

fn set_val(r: &mut i32) {
    *r = 99;
}

fn main() {
    let mut x = 0;
    set_val(&mut x);
    assert_eq!(x, 99);
}
