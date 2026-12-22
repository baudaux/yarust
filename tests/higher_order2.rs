//@ run-pass
fn fold(n: i32, init: i32, f: impl Fn(i32, i32) -> i32) -> i32 {
    let mut acc = init;
    let mut i = 1;
    while i <= n {
        acc = f(acc, i);
        i = i + 1;
    }
    acc
}

fn do_n(n: i32, f: impl Fn(i32)) {
    let mut i = 0;
    while i < n {
        f(i);
        i = i + 1;
    }
}

fn main() {
    let total = fold(3, 0, |acc: i32, x: i32| acc + x);
    assert_eq!(total, 6);

    do_n(3, |_x: i32| {});
    assert_eq!(total, 6);
}
