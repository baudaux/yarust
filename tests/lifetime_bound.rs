//@ run-pass
// Test: lifetime bound on generic type in where clause parses correctly

fn identity<'a>(x: &'a i32) -> &'a i32 where i32: 'a {
    x
}

fn main() {
    let x = 10;
    let r = identity(&x);
    assert_eq!(*r, 10);
}
