// Test: conditional move — moved in one branch, used in other is OK
// expect: not one: hello

struct Data { val: i32 }

fn consume(d: Data) {}

fn main() {
    let s = String::from("hello");
    let n = 2;
    if n == 1 {
        // s is moved here
        println!("{}", s);
    } else {
        // s is still usable here — the then-branch didn't execute
        println!("not one: {}", s);
    }
}
