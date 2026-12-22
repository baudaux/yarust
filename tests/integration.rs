//@ run-pass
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
    let mut s = Stack::new();
    s.push(10);
    s.push(20);
    s.push(30);
    assert_eq!(s.size(), 3);

    let mut top_val = 0;
    if let Some(v) = s.pop() {
        top_val = v;
    }
    assert_eq!(top_val, 30);

    // Sum elements with for loop
    let nums = vec![10, 20];
    let mut sum = 0;
    for n in nums {
        sum = sum + n;
    }
    assert_eq!(sum, 30);

    // Generics + Vec
    let vals = vec![10, 20];
    let mut doubled = Vec::new();
    let mut i = 0;
    while i < vals.len() {
        doubled.push(double(vals[i]));
        i = i + 1;
    }
    assert_eq!(doubled[0], 20);
    assert_eq!(doubled[1], 40);
}
