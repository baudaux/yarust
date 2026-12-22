//@ run-pass
struct Rect {
    w: i32,
    h: i32,
}

impl Rect {
    fn area(&self) -> i32 {
        self.w * self.h
    }

    fn new(w: i32, h: i32) -> Rect {
        Rect { w: w, h: h }
    }
}

fn main() {
    let r: Rect = Rect::new(6, 7);
    let a: i32 = r.area();
    assert_eq!(a, 42);
}
