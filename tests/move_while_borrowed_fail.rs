//@ check-fail
//@ error-pattern: cannot move out of `s` because it is borrowed
// Test: moving a value while it is borrowed should fail

fn take(s: String) {}

fn main() {
    let s = String::from("hello");
    let r = &s;
    take(s);
    let _ = r;
}
