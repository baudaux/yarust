//@ run-pass
fn increment(r: &mut i32) {
    *r = *r + 1;
}

fn swap(a: &mut i32, b: &mut i32) {
    let tmp = *a;
    *a = *b;
    *b = tmp;
}

fn sum_ref(a: &i32, b: &i32, c: &i32) -> i32 {
    *a + *b + *c
}

fn main() {
    // Basic reference and dereference
    let x = 42;
    let r = &x;
    assert_eq!(x, 42);
    assert_eq!(*r, 42);

    // Mutable reference: write through pointer
    let mut y = 50;
    let mr = &mut y;
    *mr = 100;
    assert_eq!(*mr, 100);

    // Pass &mut to function
    let mut a = 5;
    increment(&mut a);
    assert_eq!(a, 6);

    // Swap via &mut
    let mut x2 = 10;
    let mut y2 = 20;
    swap(&mut x2, &mut y2);
    assert_eq!(x2, 20);
    assert_eq!(y2, 10);

    // Immutable references to function
    let p = 10;
    let q = 20;
    let s = 30;
    assert_eq!(sum_ref(&p, &q, &s), 60);
}
