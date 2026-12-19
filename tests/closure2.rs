// expect: classify(5) = 1
// expect: classify(-3) = -1
// expect: classify(0) = 0
// expect: sum of squares 1..5 = 55
// expect: mul3(add1(4)) = 15
fn main() {
    // Multi-statement closure with block body
    let classify = |x: i32| {
        if x > 0 {
            1
        } else if x < 0 {
            -1
        } else {
            0
        }
    };

    println!("classify(5) = {}", classify(5));
    println!("classify(-3) = {}", classify(-3));
    println!("classify(0) = {}", classify(0));

    // Closure used in a loop
    let square = |n: i32| n * n;
    let mut sum = 0;
    let mut i = 1;
    while i <= 5 {
        sum = sum + square(i);
        i = i + 1;
    }
    println!("sum of squares 1..5 = {}", sum);

    // Chained closures
    let add1 = |x: i32| x + 1;
    let mul3 = |x: i32| x * 3;
    println!("mul3(add1(4)) = {}", mul3(add1(4)));
}
