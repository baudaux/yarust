// Test: v.sort() while &v is live — cannot borrow as mutable while immutably borrowed
// expect-compile-error: cannot borrow `v` as mutable because it is also borrowed as immutable

fn main() {
    let mut v = Vec::new();
    v.push(3);
    v.push(1);
    let r = &v;
    v.sort();
    println!("{}", r.len());
}
