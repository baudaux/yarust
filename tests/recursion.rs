// expect: gcd(12, 8) = 4
// expect: gcd(100, 75) = 25
// expect: 2^10 = 1024
// expect: 3^5 = 243
fn gcd(a: i32, b: i32) -> i32 {
    if b == 0 {
        a
    } else {
        gcd(b, a % b)
    }
}

fn power(base: i32, exp: i32) -> i32 {
    if exp == 0 {
        1
    } else {
        base * power(base, exp - 1)
    }
}

fn main() {
    println!("gcd(12, 8) = {}", gcd(12, 8));
    println!("gcd(100, 75) = {}", gcd(100, 75));
    println!("2^10 = {}", power(2, 10));
    println!("3^5 = {}", power(3, 5));
}
