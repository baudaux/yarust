//@ run-pass
static mut COUNTER: i32 = 0;

fn increment() {
    COUNTER += 1;
}

fn get_count() -> i32 {
    COUNTER
}

fn main() {
    assert_eq!(get_count(), 0);
    increment();
    increment();
    increment();
    assert_eq!(get_count(), 3);
    COUNTER = 100;
    assert_eq!(get_count(), 100);
}
