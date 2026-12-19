// Test: method return borrows from receiver — insert while get ref is live
// expect-compile-error: cannot borrow `v` as mutable because it is also borrowed as immutable

fn main() {
    let mut v = Vec::new();
    v.push(1);
    let val = v.get(0);
    v.push(2);
    println!("{}", val);
}
