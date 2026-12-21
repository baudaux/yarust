// expect: popped: 30
// expect: popped: 20
// expect: popped: 10
// expect: none
// expect: empty: true

fn main() {
    let mut v = vec![10, 20, 30];

    let mut sum = 0;
    while let Some(val) = v.pop() {
        println!("popped: {}", val);
        sum += val;
    }

    match v.pop() {
        Some(n) => println!("some: {}", n),
        None => println!("none"),
    }

    if v.is_empty() {
        println!("empty: true");
    }
}
