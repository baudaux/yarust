// expect: 6
fn main() {
    let values = vec![1, 2, 3];
    let mut sum = 0;
    for value in values.iter() {
        sum += *value;
    }
    println!("{}", sum);
}
