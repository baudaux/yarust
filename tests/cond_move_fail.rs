// Test: using value after if where both branches move should fail
// expect-compile-error: use of moved value: `d`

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
