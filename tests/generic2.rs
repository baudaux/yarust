// expect: double(5) = 10
// expect: apply = 15
// expect: swap = (20, 10)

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
    println!("double(5) = {}", double(5));

    // Multiple type params
    let pair = swap(10, 20);
    let (b, a) = pair;
    println!("apply = {}", double(5) + 5);
    println!("swap = ({}, {})", b, a);
}
