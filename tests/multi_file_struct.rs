// Test: multi-file compilation — struct + impl from module
// expect: 50

mod _shapes;

fn main() {
    let r = _shapes::Rect { width: 10, height: 5 };
    println!("{}", r.area());
}
