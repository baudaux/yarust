//@ run-pass
// Test: multiple type parameters in functions

fn pick_first<A, B>(a: A, b: B) -> A {
    a
}

fn pick_second<A, B>(a: A, b: B) -> B {
    b
}

fn apply_twice<T>(x: T, f: fn(T) -> T) -> T {
    f(f(x))
}

fn double(x: i32) -> i32 { x * 2 }

fn main() {
    assert_eq!(pick_first(10, 20), 10);
    assert_eq!(pick_second(10, 20), 20);
    assert_eq!(apply_twice(3, double), 12);
}
