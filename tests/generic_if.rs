// expect: 1
fn choose<T>(a: T, b: T, c: bool) -> T {
    if c { a } else { b }
}
fn main() {
    println!("{}", choose(1, 2, true));
}
