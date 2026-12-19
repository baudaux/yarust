// expect: id(42) = 42
// expect: id(true) = true
// expect: first(10, 20) = 10
// expect: second(10, 20) = 20
// expect: max(3, 7) = 7
// expect: max(9, 2) = 9

fn identity<T>(x: T) -> T {
    x
}

fn first<T>(a: T, b: T) -> T {
    a
}

fn second<T>(a: T, b: T) -> T {
    b
}

fn max<T>(a: T, b: T) -> T {
    if a > b {
        a
    } else {
        b
    }
}

fn main() {
    println!("id(42) = {}", identity(42));
    let b = identity(true);
    if b {
        println!("id(true) = true");
    }
    println!("first(10, 20) = {}", first(10, 20));
    println!("second(10, 20) = {}", second(10, 20));
    println!("max(3, 7) = {}", max(3, 7));
    println!("max(9, 2) = {}", max(9, 2));
}
