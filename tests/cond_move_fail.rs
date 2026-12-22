//@ check-fail
//@ error-pattern: use of moved value: `d`
// Test: using value after if where both branches move should fail

struct Data { val: i32 }

fn consume(d: Data) {}

fn main() {
    let d = Data { val: 1 };
    if d.val == 1 {
        consume(d);
    } else {
        consume(d);
    }
    // Both branches moved d — it's definitely moved here
    consume(d);
}
