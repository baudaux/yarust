//@ check-fail
//@ error-pattern: use of moved value: `s`
// Test: move closure captures value — use after move should fail

fn main() {
    let s = String::from("hello");
    let c = move || { let _ = s; };
    let _ = s;
    c();
}
