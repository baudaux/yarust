// expect: tick
// expect: tick
// expect: tick
// expect: done
fn main() {
    let mut i: i32 = 0;
    while i < 3 {
        println!("tick");
        i = i + 1;
    }
    println!("done");
}
