//@ run-pass
// Test: inline module — functions accessible via module::name path

mod utils {
    pub fn triple(x: i32) -> i32 {
        x * 3
    }

    pub fn double(x: i32) -> i32 {
        x * 2
    }
}

fn main() {
    assert_eq!(utils::triple(5), 15);
    assert_eq!(utils::double(4), 8);
}
