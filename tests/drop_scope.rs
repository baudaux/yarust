// Test: Drop at scope exit — inner block drops before outer continues
// expect: outer
// expect: inner
// expect: drop inner
// expect: after
// expect: drop outer

struct Guard {
    id: i32,
}

impl Drop for Guard {
    fn drop(&mut self) {
        if self.id == 1 {
            println!("drop outer");
        } else {
            println!("drop inner");
        }
    }
}

fn main() {
    let outer = Guard { id: 1 };
    println!("outer");
    {
        let inner = Guard { id: 2 };
        println!("inner");
    }
    println!("after");
}
