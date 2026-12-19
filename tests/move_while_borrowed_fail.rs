// Test: moving a value while it is borrowed should fail
// expect-compile-error: cannot move out of `s` because it is borrowed

fn take(s: String) {}

fn main() {
    let s = String::from("hello");
    let r = &s;
    take(s);
    println!("{}", r);
}
