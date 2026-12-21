// expect: 3
fn foo(x: &i32) -> i32 {
    match x {
        &v => v,
    }
}
fn main() {
    let a = 3;
    println!("{}", foo(&a));
}
