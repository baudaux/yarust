// expect: 4
fn add_with_early_return<T: Copy>(x: T) -> T {
    x + { return x }
}
fn main() {
    let r = add_with_early_return(4);
    println!("{}", r);
}
