//@ run-pass
// Test: reborrow through a mutable reference

fn main() {
    let mut x = 42;
    let r1 = &mut x;
    // Reborrow: r2 borrows through r1
    let r2 = &mut *r1;
    // While r2 is live, r1 is reborrowed — but r2 can be used
    assert_eq!(*r2, 42);
    // After r2's last use, r1 is accessible again (NLL)
}
