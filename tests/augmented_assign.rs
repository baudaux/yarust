// expect: 15 7 24
fn main() {
    let mut x = 10;
    x += 5;
    let mut y = 10;
    y -= 3;
    let mut z = 6;
    z *= 4;
    println!("{} {} {}", x, y, z);
}
