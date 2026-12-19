// expect: sum = 60
// expect: point = (10, 20)
// expect: id = 42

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
    println!("sum = {}", add(a, add(b, c)));

    let (x, y) = make_pair(10, 20);
    println!("point = ({}, {})", x, y);

    type Id = i32;
    let id: Id = 42;
    println!("id = {}", id);
}
