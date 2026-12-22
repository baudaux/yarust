//@ run-pass
fn main() {
    // Simple while loop
    let mut i: i32 = 0;
    while i < 3 {
        i = i + 1;
    }
    assert_eq!(i, 3);

    // Nested while loops — matrix iteration
    let mut sum: i32 = 0;
    let mut r: i32 = 0;
    while r < 3 {
        let mut c: i32 = 0;
        while c < 4 {
            sum += 1;
            c += 1;
        }
        r += 1;
    }
    assert_eq!(sum, 12);

    // Nested loops with break
    let mut count: i32 = 0;
    let mut x: i32 = 0;
    while x < 5 {
        let mut y: i32 = 0;
        while y < 5 {
            if y >= x {
                break;
            }
            count += 1;
            y += 1;
        }
        x += 1;
    }
    assert_eq!(count, 10);

    // Nested for loops
    let mut total: i32 = 0;
    for i in 0..3 {
        for j in 0..3 {
            total += i * 3 + j;
        }
    }
    assert_eq!(total, 36);

    // Triple nested loop
    let mut deep: i32 = 0;
    for a in 0..2 {
        for b in 0..3 {
            for c in 0..4 {
                deep += 1;
            }
        }
    }
    assert_eq!(deep, 24);
}
