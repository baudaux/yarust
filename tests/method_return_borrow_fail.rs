//@ check-fail
//@ error-pattern: cannot borrow `v` as mutable because it is also borrowed as immutable
// Test: method return borrows from receiver — insert while get ref is live

fn main() {
    let mut v = Vec::new();
    v.push(1);
    let val = v.get(0);
    v.push(2);
    let _ = val;
}
