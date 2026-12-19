// Test: Drop ordering — locals dropped in reverse declaration order
// expect: a
// expect: b
// expect: drop b
// expect: drop a

struct Named {
    name: i32,
}

impl Drop for Named {
    fn drop(&mut self) {
        if self.name == 1 {
            println!("drop a");
        } else {
            println!("drop b");
        }
    }
}

fn main() {
    let a = Named { name: 1 };
    println!("a");
    let b = Named { name: 2 };
    println!("b");
}
