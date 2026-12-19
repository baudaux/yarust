// Test: move closure captures non-Copy variable — can't use after closure
// expect-compile-error: use of moved value: `s`

fn apply(f: impl Fn() -> i32) -> i32 {
    f()
}

fn main() {
    let s = String::from("hello");
    let f = move || {
        println!("{}", s);
        0
    };
    // s was moved into the closure — can't use it
    println!("{}", s);  // ERROR
}
