// expect: copy ok: 42, 42
// expect: ref ok: 10
// expect: multi shared: 5, 5
// expect: moved box: 99
// expect: scope shared: 7
// expect: scope mut ok: 50

fn use_box(b: Box<i32>) -> i32 {
    *b
}

fn main() {
    // Copy types: reuse is fine
    let x = 42;
    let y = x;
    let z = x;
    println!("copy ok: {}, {}", y, z);

    // Shared borrows: multiple & ok
    let a = 10;
    let r1 = &a;
    let r2 = &a;
    println!("ref ok: {}", *r1);

    // Multiple shared refs to same value
    let b = 5;
    let s1 = &b;
    let s2 = &b;
    println!("multi shared: {}, {}", *s1, *s2);

    // Box move (use once)
    let bx = Box::new(99);
    let v = use_box(bx);
    println!("moved box: {}", v);

    // Shared borrow in inner scope, then reuse after scope exit
    let q = 7;
    {
        let sr = &q;
    }
    // sr out of scope — q usable again
    println!("scope shared: {}", q);

    // Mutable borrow released by scope, re-borrow allowed
    let mut g = 50;
    {
        let m1 = &mut g;
    }
    {
        let m2 = &mut g;
    }
    println!("scope mut ok: {}", g);
}
