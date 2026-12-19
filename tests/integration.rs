// expect: === Stack Calculator ===
// expect: push 10
// expect: push 20
// expect: push 30
// expect: pop: Some(30)
// expect: sum = 30
// expect: stack size = 3
// expect: doubled: [20, 40]

enum Option {
    None,
    Some(i32),
}

struct Stack {
    data: Vec<i32>,
}

impl Stack {
    fn new() -> Stack {
        Stack { data: Vec::new() }
    }

    fn push(&mut self, val: i32) {
        self.data.push(val);
    }

    fn pop(&mut self) -> Option {
        if self.data.len() == 0 {
            None
        } else {
            let len = self.data.len();
            let val = self.data[len - 1];
            // Can't actually shrink yet, but we simulate
            Some(val)
        }
    }

    fn size(&self) -> i32 {
        self.data.len()
    }
}

fn double<T>(x: T) -> T {
    x + x
}

fn main() {
    println!("=== Stack Calculator ===");

    let mut s = Stack::new();
    s.push(10);
    println!("push 10");
    s.push(20);
    println!("push 20");
    s.push(30);
    println!("push 30");

    let top = s.pop();
    if let Some(v) = top {
        println!("pop: Some({})", v);
    }

    // Sum elements with for loop
    let nums = vec![10, 20];
    let mut sum = 0;
    for n in nums {
        sum = sum + n;
    }
    println!("sum = {}", sum);
    println!("stack size = {}", s.size());

    // Generics + Vec
    let vals = vec![10, 20];
    let mut doubled = Vec::new();
    let mut i = 0;
    while i < vals.len() {
        doubled.push(double(vals[i]));
        i = i + 1;
    }
    println!("doubled: [{}, {}]", doubled[0], doubled[1]);
}
