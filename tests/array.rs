// expect: a[0] = 10
// expect: a[2] = 30
// expect: a[4] = 50
// expect: b[1] = 200
// expect: sum = 150
fn main() {
    let a: [i32; 5] = [10, 20, 30, 40, 50];
    println!("a[0] = {}", a[0]);
    println!("a[2] = {}", a[2]);
    println!("a[4] = {}", a[4]);

    let mut b: [i32; 3] = [0; 3];
    b[0] = 100;
    b[1] = 200;
    b[2] = 300;
    println!("b[1] = {}", b[1]);

    let mut sum: i32 = 0;
    for i in 0..5 {
        sum += a[i];
    }
    println!("sum = {}", sum);
}
