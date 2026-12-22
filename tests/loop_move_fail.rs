//@ check-fail
//@ error-pattern: use of moved value: `d`
// Test: moving non-Copy value in loop should fail on second iteration

struct Data { val: i32 }

fn consume(d: Data) {}

fn main() {
    let d = Data { val: 1 };
    let mut i = 0;
    while i < 3 {
        consume(d);  // ERROR: moved on first iteration, used-after-move on second
        i = i + 1;
    }
}
