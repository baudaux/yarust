// Test: NLL — shared borrow dead before mutable push (OK)
// expect: 1

fn main() {
    let mut v = Vec::new();
    v.push(1);
    let r = &v;
    println!("{}", r.len());
    v.push(2);
}
