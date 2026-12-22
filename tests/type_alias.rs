//@ run-pass
type Int = i32;
type Pair = (i32, i32);

fn add(a: Int, b: Int) -> Int {
    a + b
}

fn make_pair(x: Int, y: Int) -> Pair {
    (x, y)
}

fn main() {
    let a: Int = 10;
    let b: Int = 20;
    let c: Int = 30;
    assert_eq!(add(a, add(b, c)), 60);

    let (x, y) = make_pair(10, 20);
    assert_eq!(x, 10);
    assert_eq!(y, 20);

    type Id = i32;
    let id: Id = 42;
    assert_eq!(id, 42);
}
