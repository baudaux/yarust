//@ run-pass
fn use_box(b: Box<i32>) -> i32 {
    *b
}

fn main() {
    // Copy types: reuse is fine
    let x = 42;
    let y = x;
    let z = x;
    assert_eq!(y, 42);
    assert_eq!(z, 42);

    // Shared borrows: multiple & ok
    let a = 10;
    let r1 = &a;
    let r2 = &a;
    assert_eq!(*r1, 10);

    // Multiple shared refs to same value
    let b = 5;
    let s1 = &b;
    let s2 = &b;
    assert_eq!(*s1, 5);
    assert_eq!(*s2, 5);

    // Box move (use once)
    let bx = Box::new(99);
    let v = use_box(bx);
    assert_eq!(v, 99);

    // Shared borrow in inner scope, then reuse after scope exit
    let q = 7;
    {
        let sr = &q;
    }
    // sr out of scope — q usable again
    assert_eq!(q, 7);

    // Mutable borrow released by scope, re-borrow allowed
    let mut g = 50;
    {
        let m1 = &mut g;
    }
    {
        let m2 = &mut g;
    }
    assert_eq!(g, 50);
}
