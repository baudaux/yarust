// Test: #[derive(Clone)] — clone creates independent copy
// expect: 10
// expect: 10

#[derive(Clone)]
struct Num {
    val: i32,
}

fn main() {
    let a = Num { val: 10 };
    let b = a.clone();
    println!("{}", a.val);
    println!("{}", b.val);
}
