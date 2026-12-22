//@ check-fail
//@ error-pattern: cannot borrow `b` as mutable because it is also borrowed as immutable
// Test: mutating through &mut self while shared borrow exists

struct Buf {
    data: i32,
}

impl Buf {
    fn set(&mut self, val: i32) {
        self.data = val;
    }
}

fn main() {
    let mut b = Buf { data: 1 };
    let r = &b;
    b.set(10);
    let _ = r.data;
}
