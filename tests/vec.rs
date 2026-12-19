// expect: len = 0
// expect: len = 3
// expect: v[0] = 10
// expect: v[1] = 20
// expect: v[2] = 30
// expect: sum = 60

fn main() {
    let mut v: Vec<i32> = Vec::new();
    println!("len = {}", v.len());

    v.push(10);
    v.push(20);
    v.push(30);
    println!("len = {}", v.len());

    println!("v[0] = {}", v[0]);
    println!("v[1] = {}", v[1]);
    println!("v[2] = {}", v[2]);

    let mut sum = 0;
    let mut i = 0;
    while i < v.len() {
        sum = sum + v[i];
        i = i + 1;
    }
    println!("sum = {}", sum);
}
