// expect: 12
fn main() {
    let values = vec![1, 2, 3];
    let mut sum = 0;
    values.iter().for_each(|n| {
        sum += *n;
    });
    println!("{}", sum * 2);
}
