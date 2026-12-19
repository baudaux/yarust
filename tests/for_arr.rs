// expect: sum = 150
// expect: 10
// expect: 20
// expect: 30
// expect: 40
// expect: 50
fn main() {
    let data = [10, 20, 30, 40, 50];
    let mut sum = 0;
    for i in 0..data.len() {
        sum = sum + data[i];
    }
    println!("sum = {}", sum);

    // Print each element
    for i in 0..data.len() {
        println!("{}", data[i]);
    }
}
