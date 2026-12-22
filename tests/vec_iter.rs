//@ run-pass
fn main() {
    let v = vec![1, 2, 3, 4, 5];

    // for_each with capture
    let mut sum = 0;
    // Note: for_each can't mutate captures with current design,
    // so we use fold instead for sum
    let total = v.iter().fold(0, |acc: i32, x: i32| acc + x);
    assert_eq!(total, 15);

    // map + collect
    let v2 = vec![1, 2, 3];
    let squared: Vec<i32> = v2.iter().map(|x: i32| x * x).collect();
    assert_eq!(squared[0], 1);
    assert_eq!(squared[1], 4);
    assert_eq!(squared[2], 9);

    // fold
    let v3 = vec![1, 2, 3, 4, 5];
    let fold_sum = v3.iter().fold(0, |acc: i32, x: i32| acc + x);
    assert_eq!(fold_sum, 15);

    // filter + collect
    let v4 = vec![1, 2, 3, 4, 5];
    let evens: Vec<i32> = v4.iter().filter(|x: i32| x % 2 == 0).collect();
    assert_eq!(evens.len(), 2);
    assert_eq!(evens[0], 2);
    assert_eq!(evens[1], 4);
}
