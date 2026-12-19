// Test: Drop trait — destructor called when value goes out of scope
// expect: creating
// expect: dropping

struct Foo {
    x: i32,
}

impl Drop for Foo {
    fn drop(&mut self) {
        println!("dropping");
    }
}

fn main() {
    println!("creating");
    let f = Foo { x: 42 };
}
