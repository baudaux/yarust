// expect: a is true
// expect: b is false
// expect: a || b is true
// expect: a && b is false
// expect: !a is false
fn main() {
    let a: bool = true;
    let b: bool = false;
    let c: bool = a && b;
    let d: bool = a || b;
    let e: bool = !a;

    if a {
        println!("a is true");
    }
    if !b {
        println!("b is false");
    }
    if d {
        println!("a || b is true");
    }
    if !c {
        println!("a && b is false");
    }
    if !e {
        println!("!a is false");
    }
}
