//@ run-pass
// Test: multi-file compilation — struct + impl from module

mod _shapes;

fn main() {
    let r = _shapes::Rect { width: 10, height: 5 };
    assert_eq!(r.area(), 50);
}
