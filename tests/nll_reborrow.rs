// Test: reborrow then use original after reborrow dies (OK)
// expect: 5

fn main() {
    let mut x = 5;
    let r1 = &mut x;
    let r2 = &*r1;
    println!("{}", *r1);
}
