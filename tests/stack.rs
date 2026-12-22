//@ run-pass
struct Stack {
    data: [i32; 16],
    top: i32,
}

impl Stack {
    fn new() -> Stack {
        Stack { data: [0; 16], top: 0 }
    }

    fn push(&self, val: i32) {
        self.data[self.top] = val;
        self.top = self.top + 1;
    }

    fn pop(&self) -> i32 {
        self.top = self.top - 1;
        self.data[self.top]
    }

    fn peek(&self) -> i32 {
        self.data[self.top - 1]
    }

    fn size(&self) -> i32 {
        self.top
    }
}

fn main() {
    let s = Stack::new();
    s.push(10);
    s.push(20);
    s.push(30);
    assert_eq!(s.size(), 3);
    assert_eq!(s.peek(), 30);
    assert_eq!(s.pop(), 30);
    assert_eq!(s.pop(), 20);
    assert_eq!(s.size(), 1);
}
