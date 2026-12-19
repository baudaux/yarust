// expect: popped: 30
// expect: popped: 20
// expect: popped: 10
// expect: popped: 0
// expect: empty: true

fn main() {
    let mut v = vec![10, 20, 30];

    let a = v.pop();
    println!("popped: {}", a);
    let b = v.pop();
    println!("popped: {}", b);
    let c = v.pop();
    println!("popped: {}", c);
    let d = v.pop();
    println!("popped: {}", d);

    if v.is_empty() {
        println!("empty: true");
    }
}
