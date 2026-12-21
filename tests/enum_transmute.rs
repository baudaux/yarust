// expect: 2
#[repr(i32)]
enum Foo { A, B, C }
fn main() {
    let v = Foo::C;
    let n: i32 = unsafe { std::mem::transmute(v) };
    println!("{}", n);
}
