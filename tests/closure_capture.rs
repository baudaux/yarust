// expect: add_offset(10): 52
// expect: scaled(3): 15
// expect: counter result: 10
// expect: multi capture: 30

fn apply(f: impl Fn(i32) -> i32, x: i32) -> i32 {
    f(x)
}

fn fold(n: i32, init: i32, f: impl Fn(i32, i32) -> i32) -> i32 {
    let mut acc = init;
    let mut i = 1;
    while i <= n {
        acc = f(acc, i);
        i = i + 1;
    }
    acc
}

fn main() {
    // Single capture
    let offset = 42;
    let result1 = apply(|x: i32| x + offset, 10);
    println!("add_offset(10): {}", result1);

    // Capture in different context
    let scale = 5;
    let result2 = apply(|x: i32| x * scale, 3);
    println!("scaled(3): {}", result2);

    // Capture used in fold
    let step = 2;
    let result3 = fold(5, 0, |acc: i32, _i: i32| acc + step);
    println!("counter result: {}", result3);

    // Multiple captures
    let a = 10;
    let b = 20;
    let result4 = apply(|x: i32| x + a + b, 0);
    println!("multi capture: {}", result4);
}
