//@ run-pass
enum Option {
    None,
    Some(i32),
}

impl Option {
    fn map_double(&self) -> Option {
        if self.is_some() {
            Some(self.unwrap() * 2)
        } else {
            None
        }
    }

    fn or_else(&self, default: i32) -> i32 {
        if self.is_some() {
            self.unwrap()
        } else {
            default
        }
    }
}

fn main() {
    let a = Some(42);
    assert_eq!(a.unwrap(), 42);

    let b = None;
    assert_eq!(b.unwrap_or(0), 0);

    let c = Some(42);
    let d = c.map_double();
    assert_eq!(d.unwrap(), 84);

    let e = None;
    assert_eq!(e.or_else(99), 99);
}
