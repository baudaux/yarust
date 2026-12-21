// expect: 1
struct Pair { x: i32, y: i32 }
fn main() {
    let p = Pair { x: 10, y: 20 };
    let n = match p {
        Pair { x, y } if x == 10 && y == 20 => 1,
        _ => 0,
    };
    println!("{}", n);
}
