// Test: move closure captures value — use after move should fail
// expect-compile-error: use of moved value: `s`

fn main() {
    let s = String::from("hello");
    let c = move || println!("{}", s);
    println!("{}", s);
    c();
}
