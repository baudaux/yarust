// Test: sequential mutable method calls on Vec (OK — NLL, self-borrows)
// expect: 3

fn main() {
    let mut v = Vec::new();
    v.push(1);
    v.push(2);
    v.push(3);
    println!("{}", v.len());
}
