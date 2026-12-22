//@ run-pass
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
    assert_eq!(identity(42), 42);
    let b = identity(true);
    assert!(b);
    assert_eq!(first(10, 20), 10);
    assert_eq!(second(10, 20), 20);
    assert_eq!(max(3, 7), 7);
    assert_eq!(max(9, 2), 9);
}
