// expect: 25
fn add_ten(r: &mut i32) {
    *r += 10;
}

fn main() {
    let mut x = 15;
    add_ten(&mut x);
    println!("{}", x);
}
