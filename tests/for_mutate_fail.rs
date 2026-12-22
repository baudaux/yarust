//@ check-fail
//@ error-pattern: cannot borrow `v` as mutable because it is also borrowed as immutable
// Test: vec push while iterating — cannot borrow as mutable while borrowed as immutable

fn main() {
    let mut v = Vec::new();
    v.push(1);
    v.push(2);
    for x in &v {
        v.push(*x);
    }
}
