//@ run-pass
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
    assert_eq!(gcd(12, 8), 4);
    assert_eq!(gcd(100, 75), 25);
    assert_eq!(power(2, 10), 1024);
    assert_eq!(power(3, 5), 243);
}
