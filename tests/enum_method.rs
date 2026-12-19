// expect: Some(42) contains 42
// expect: None contains 0
// expect: mapped: 84
// expect: or_else: 99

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
    println!("Some(42) contains {}", a.unwrap());

    let b = None;
    println!("None contains {}", b.unwrap_or(0));

    let c = Some(42);
    let d = c.map_double();
    println!("mapped: {}", d.unwrap());

    let e = None;
    println!("or_else: {}", e.or_else(99));
}
