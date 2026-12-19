// expect: x += 5: 15
// expect: x -= 3: 12
// expect: x *= 2: 24
// expect: sum = 15
fn main() {
    let mut x: i32 = 10;
    x += 5;
    println!("x += 5: {}", x);
    x -= 3;
    println!("x -= 3: {}", x);
    x *= 2;
    println!("x *= 2: {}", x);

    let mut sum: i32 = 0;
    let mut i: i32 = 1;
    while i <= 5 {
        sum += i;
        i += 1;
    }
    println!("sum = {}", sum);
}
