// expect: 6
fn main() {
    let v = vec![1, 2, 3];
    let mut sum = 0;
    v.iter().for_each(|n| {
        sum += *n;
    });
    println!("{}", sum);
}
