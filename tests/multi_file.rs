// Test: multi-file compilation — mod loads from separate .rs file
// expect: 30
// expect: 200

mod _math;

fn main() {
    let sum = _math::add(10, 20);
    println!("{}", sum);
    let product = _math::mul(10, 20);
    println!("{}", product);
}
