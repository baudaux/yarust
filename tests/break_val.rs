//@ run-pass
fn find_first_div(n: i32) -> i32 {
    let mut i: i32 = 2;
    loop {
        if n % i == 0 {
            break i;
        }
        i += 1;
        if i > n {
            break 0;
        }
    }
}

fn main() {
    assert_eq!(find_first_div(15), 3);
    assert_eq!(find_first_div(7), 7);
    assert_eq!(find_first_div(100), 2);
}
