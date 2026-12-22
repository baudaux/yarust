//@ run-pass
fn double<T>(x: T) -> T {
    x + x
}

fn apply<T>(f: fn(T) -> T, x: T) -> T {
    f(x)
}

fn swap<A, B>(a: A, b: B) -> (B, A) {
    (b, a)
}

fn main() {
    assert_eq!(double(5), 10);

    // Multiple type params
    let pair = swap(10, 20);
    let (b, a) = pair;
    assert_eq!(double(5) + 5, 15);
    assert_eq!(b, 20);
    assert_eq!(a, 10);
}
