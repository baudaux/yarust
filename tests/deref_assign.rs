// Test: assign through mutable reference dereference
// expect: val=99

fn set_val(r: &mut i32) {
    *r = 99;
}

fn main() {
    let mut x = 0;
    set_val(&mut x);
    println!("val={}", x);
}
