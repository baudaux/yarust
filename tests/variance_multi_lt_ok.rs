// Test: multi-lifetime struct — both fields match, should compile
// expect: done

struct Pair<'a, 'b> {
    first: &'a i32,
    second: &'b i32,
}

fn ok<'a, 'b>(x: &'a i32, y: &'b i32) {
    let p: Pair<'a, 'b> = Pair { first: x, second: y };
}

fn main() {
    let a = 10;
    let b = 20;
    ok(&a, &b);
    println!("done");
}
