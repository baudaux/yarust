// expect: 11
struct Foo { x: i32, y: i32 }
fn main() {
    let mut f = Foo { x: 10, y: 0 };
    match f {
        Foo { ref mut x, .. } => *x = 11,
    }
    println!("{}", f.x);
}
