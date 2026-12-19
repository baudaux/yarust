// Test: borrow within inner scope — does not escape (OK)
// expect: 5

fn main() {
    let x = 5;
    {
        let r = &x;
        println!("{}", *r);
    }
}
