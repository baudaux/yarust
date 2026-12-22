//@ check-fail
//@ error-pattern: cannot borrow `v` as mutable because it is also borrowed as immutable
// Test: v.sort() while &v is live — cannot borrow as mutable while immutably borrowed

fn main() {
    let mut v = Vec::new();
    v.push(3);
    v.push(1);
    let r = &v;
    v.sort();
    let _ = r.len();
}
