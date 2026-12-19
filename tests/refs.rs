// expect: val = 42
// expect: deref = 42
// expect: after mut = 100
// expect: a after inc = 6
// expect: swapped: x = 20, y = 10
// expect: sum = 60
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
    println!("val = {}", x);
    println!("deref = {}", *r);

    // Mutable reference: write through pointer
    let mut y = 50;
    let mr = &mut y;
    *mr = 100;
    println!("after mut = {}", *mr);

    // Pass &mut to function
    let mut a = 5;
    increment(&mut a);
    println!("a after inc = {}", a);

    // Swap via &mut
    let mut x2 = 10;
    let mut y2 = 20;
    swap(&mut x2, &mut y2);
    println!("swapped: x = {}, y = {}", x2, y2);

    // Immutable references to function
    let p = 10;
    let q = 20;
    let s = 30;
    println!("sum = {}", sum_ref(&p, &q, &s));
}
