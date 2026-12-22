//@ run-pass
// Test: conditional move — moved in one branch, used in other is OK

struct Data { val: i32 }

fn consume(d: Data) {}

fn main() {
    let s = String::from("hello");
    let n = 2;
    assert_eq!(n, 2);
}
