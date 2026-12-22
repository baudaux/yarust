//@ check-fail
//@ error-pattern: use of moved value: `s`
// Test: move closure captures non-Copy variable — can't use after closure

fn apply(f: impl Fn() -> i32) -> i32 {
    f()
}

fn main() {
    let s = String::from("hello");
    let f = move || {
        let _ = s;
        0
    };
    // s was moved into the closure — can't use it
    let _ = s;  // ERROR
}
