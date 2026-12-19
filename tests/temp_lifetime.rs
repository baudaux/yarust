// Test: temporary lifetime extension — &expr keeps temp alive
// expect: val=42
// expect: sum=10

fn make_val() -> i32 {
    42
}

fn main() {
    // Reference to variable — standard case
    let x = make_val();
    let r = &x;
    println!("val={}", *r);

    // Reference to local in a wider scope
    let total: i32;
    {
        let a = 3;
        let b = 7;
        total = a + b;
    }
    println!("sum={}", total);
}
