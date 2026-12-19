// expect: sum 0..5 = 10
// expect: sum 1..=10 = 55
// expect: tick 0
// expect: tick 1
// expect: tick 2
fn main() {
    let mut sum: i32 = 0;
    for i in 0..5 {
        sum += i;
    }
    println!("sum 0..5 = {}", sum);

    let mut sum2: i32 = 0;
    for i in 1..=10 {
        sum2 += i;
    }
    println!("sum 1..=10 = {}", sum2);

    for i in 0..3 {
        println!("tick {}", i);
    }
}
