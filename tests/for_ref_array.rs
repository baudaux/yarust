fn main() {
    // for i in &array with *i deref
    let x = [3, 3, 3];
    for i in &x {
        assert_eq!(*i, 3);
    }

    // Sum via deref
    let arr = [10, 20, 30];
    let mut sum = 0;
    for v in &arr {
        sum += *v;
    }
    assert_eq!(sum, 60);

    // Direct value use (no deref)
    let nums = [1, 2, 3, 4, 5];
    let mut total = 0;
    for n in &nums {
        total += n;
    }
    assert_eq!(total, 15);
}
