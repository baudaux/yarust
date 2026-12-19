// NLL: borrows end at last use, not at scope end.
// These patterns are rejected by a scope-based checker but accepted by NLL.
// expect: reborrow ok: 20
// expect: shared then mut: 99
// expect: sequential ok: 42

fn main() {
    // Pattern 1: &mut after unused shared borrow
    // r1 is never used after creation, so its borrow dies immediately.
    let mut a = 10;
    let r1 = &a;
    let r2 = &mut a; // OK with NLL — r1 is dead
    *r2 = 20;
    println!("reborrow ok: {}", *r2);

    // Pattern 2: shared borrow used, then mutable borrow after last use
    let mut b = 50;
    let s = &b;
    let _v = *s;       // last use of s — borrow dies here
    let m = &mut b;    // OK with NLL — s's borrow already ended
    *m = 99;
    println!("shared then mut: {}", *m);

    // Pattern 3: two sequential &mut to the same variable (no overlap)
    let mut c = 42;
    let m1 = &mut c;
    let _u = *m1;      // last use of m1 — borrow dies here
    let m2 = &mut c;   // OK with NLL — m1's borrow already ended
    let _w = *m2;
    println!("sequential ok: {}", c);
}
