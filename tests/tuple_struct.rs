// expect: 42
struct Counter(i32);

fn main() {
    let c = Counter(42);
    let Counter(n) = c;
    println!("{}", n);
}
