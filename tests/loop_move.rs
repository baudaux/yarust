// Test: loop-conditional move precision — Copy types OK in loop
// expect: i=1
// expect: i=2
// expect: i=3

fn main() {
    let mut i = 0;
    while i < 3 {
        i = i + 1;
        // i32 is Copy, so this is fine in a loop
        let x = i;
        println!("i={}", x);
    }
}
