// expect: area = 15
struct Rect {
    w: i32,
    h: i32,
}

fn area(r: Rect) -> i32 {
    r.w * r.h
}

fn main() {
    let r: Rect = Rect { w: 5, h: 3 };
    let a: i32 = area(r);
    println!("area = {}", a);
}
