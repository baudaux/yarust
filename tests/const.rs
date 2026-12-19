// expect: MAX = 100
// expect: clamp(50) = 50
// expect: clamp(200) = 100
// expect: pi ~ 3
const MAX: i32 = 100;
const PI_APPROX: i32 = 3;

fn clamp(x: i32) -> i32 {
    if x > MAX {
        return MAX;
    }
    x
}

fn main() {
    println!("MAX = {}", MAX);
    println!("clamp(50) = {}", clamp(50));
    println!("clamp(200) = {}", clamp(200));
    println!("pi ~ {}", PI_APPROX);
}
