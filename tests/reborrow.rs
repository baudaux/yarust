// Test: reborrow through a mutable reference
// expect: val=42

fn main() {
    let mut x = 42;
    let r1 = &mut x;
    // Reborrow: r2 borrows through r1
    let r2 = &mut *r1;
    // While r2 is live, r1 is reborrowed — but r2 can be used
    println!("val={}", *r2);
    // After r2's last use, r1 is accessible again (NLL)
}
