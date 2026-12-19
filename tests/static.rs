// expect: count = 0
// expect: count = 3
// expect: count = 100
static mut COUNTER: i32 = 0;

fn increment() {
    COUNTER += 1;
}

fn get_count() -> i32 {
    COUNTER
}

fn main() {
    println!("count = {}", get_count());
    increment();
    increment();
    increment();
    println!("count = {}", get_count());
    COUNTER = 100;
    println!("count = {}", get_count());
}
