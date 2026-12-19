// expect: 0: zero
// expect: 1: small
// expect: 2: small
// expect: 3: small
// expect: 4: medium
// expect: 5: medium
// expect: 6: medium
// expect: 7: medium
// expect: 8: medium
// expect: 9: medium
// expect: 10: medium
// expect: 11: large
// expect: 12: large
// expect: 13: large
// expect: 14: large
fn classify(n: i32) -> &str {
    match n {
        0 => "zero",
        1 | 2 | 3 => "small",
        4..=10 => "medium",
        _ => "large",
    }
}

fn main() {
    for i in 0..15 {
        println!("{}: {}", i, classify(i));
    }
}
