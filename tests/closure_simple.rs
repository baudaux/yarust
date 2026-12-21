// expect: 6
fn main() {
    let mut sum = 0;
    let f = |n: i32| { sum += n; };
    f(1);
    f(2);
    f(3);
    println!("{}", sum);
}
