// expect: len = 3
// expect: len = 8
// expect: sum = 15
fn sum(arr: [i32; 5]) -> i32 {
    let mut total = 0;
    let mut i = 0;
    while i < arr.len() {
        total = total + arr[i];
        i = i + 1;
    }
    total
}

fn main() {
    let a = [10, 20, 30];
    println!("len = {}", a.len());

    let b = [0; 8];
    println!("len = {}", b.len());

    let c = [1, 2, 3, 4, 5];
    println!("sum = {}", sum(c));
}
