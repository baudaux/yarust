// Test: struct with mixed primitive type fields
// expect: 10
// expect: 3.140000
// expect: 255

struct Mixed {
    count: i32,
    value: f64,
    byte: u8,
}

fn main() {
    let m = Mixed { count: 10, value: 3.14, byte: 255 };
    println!("{}", m.count);
    println!("{}", m.value);
    println!("{}", m.byte);
}
