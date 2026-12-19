// Test: inline module — functions accessible via module::name path
// expect: 15
// expect: 8

mod utils {
    pub fn triple(x: i32) -> i32 {
        x * 3
    }

    pub fn double(x: i32) -> i32 {
        x * 2
    }
}

fn main() {
    println!("{}", utils::triple(5));
    println!("{}", utils::double(4));
}
