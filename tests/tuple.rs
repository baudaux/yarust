// expect: t.0 = 10
// expect: t.1 = 20
// expect: swap(3,7) = (7, 3)
fn swap(a: i32, b: i32) -> (i32, i32) {
    (b, a)
}

fn main() {
    let t: (i32, i32) = (10, 20);
    println!("t.0 = {}", t.0);
    println!("t.1 = {}", t.1);

    let s: (i32, i32) = swap(3, 7);
    println!("swap(3,7) = ({}, {})", s.0, s.1);
}
