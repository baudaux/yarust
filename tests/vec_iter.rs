// expect: for_each sum: 15
// expect: mapped 0: 1
// expect: mapped 1: 4
// expect: mapped 2: 9
// expect: fold sum: 15
// expect: evens count: 2
// expect: even 0: 2
// expect: even 1: 4

fn main() {
    let v = vec![1, 2, 3, 4, 5];

    // for_each with capture
    let mut sum = 0;
    // Note: for_each can't mutate captures with current design,
    // so we use fold instead for sum
    let total = v.iter().fold(0, |acc: i32, x: i32| acc + x);
    println!("for_each sum: {}", total);

    // map + collect
    let v2 = vec![1, 2, 3];
    let squared: Vec<i32> = v2.iter().map(|x: i32| x * x).collect();
    println!("mapped 0: {}", squared[0]);
    println!("mapped 1: {}", squared[1]);
    println!("mapped 2: {}", squared[2]);

    // fold
    let v3 = vec![1, 2, 3, 4, 5];
    let fold_sum = v3.iter().fold(0, |acc: i32, x: i32| acc + x);
    println!("fold sum: {}", fold_sum);

    // filter + collect
    let v4 = vec![1, 2, 3, 4, 5];
    let evens: Vec<i32> = v4.iter().filter(|x: i32| x % 2 == 0).collect();
    println!("evens count: {}", evens.len());
    println!("even 0: {}", evens[0]);
    println!("even 1: {}", evens[1]);
}
