// expect-compile-error: use of moved value: `s`
// expect-compile-error: cannot borrow `x` as mutable because it is also borrowed as immutable
// expect-compile-error: cannot borrow `y` as mutable more than once at a time
// expect-compile-error: cannot borrow `z` as mutable, as it is not declared as mutable
// expect-compile-error: cannot borrow `s2` as immutable: value has been moved

fn consume(s: String) {}
fn use_i32(_r: &i32) {}
fn use_mut(_r: &mut i32) {}

fn main() {
    // Use after move
    let s = String::from("hello");
    consume(s);
    consume(s); // ERROR: use of moved value

    // Mutable borrow while shared borrow is still live (NLL: r1 used AFTER r2)
    let mut x = 10;
    let r1 = &x;
    let r2 = &mut x; // ERROR: cannot borrow as mutable
    use_i32(r1);      // r1 is used here, so its borrow is still active at r2

    // Double mutable borrow (NLL: m1 used AFTER m2)
    let mut y = 20;
    let m1 = &mut y;
    let m2 = &mut y; // ERROR: cannot borrow as mutable more than once
    use_mut(m1);      // m1 is used here, so its borrow is still active at m2

    // &mut of non-mut variable
    let z = 5;
    let rz = &mut z; // ERROR: not declared as mutable

    // Borrow after move
    let s2 = String::from("world");
    consume(s2);
    let rs = &s2; // ERROR: value has been moved
}
