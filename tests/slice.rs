// expect: slice len: 5
// expect: slice[0]: 10
// expect: slice[2]: 30
// expect: slice[4]: 50
// expect: slice sum: 150
// expect: vec slice len: 3
// expect: vec slice[1]: 20
// expect: fn sum: 60

fn sum_slice(s: &[i32]) -> i32 {
    let mut total = 0;
    let mut i = 0;
    while i < s.len() {
        total = total + s[i];
        i = i + 1;
    }
    total
}

fn main() {
    // Create slice from array
    let arr = [10, 20, 30, 40, 50];
    let s: &[i32] = &arr;

    println!("slice len: {}", s.len());
    println!("slice[0]: {}", s[0]);
    println!("slice[2]: {}", s[2]);
    println!("slice[4]: {}", s[4]);

    // Iterate over slice
    let mut sum = 0;
    for x in s {
        sum = sum + x;
    }
    println!("slice sum: {}", sum);

    // Create slice from Vec
    let v = vec![10, 20, 30];
    let vs = v.as_slice();
    println!("vec slice len: {}", vs.len());
    println!("vec slice[1]: {}", vs[1]);

    // Pass slice to function
    let arr2 = [10, 20, 30];
    let result = sum_slice(&arr2);
    println!("fn sum: {}", result);
}
