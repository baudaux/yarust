//@ run-pass
// Test: method chaining with self-returning methods

struct Builder {
    x: i32,
    y: i32,
    z: i32,
}

impl Builder {
    fn new() -> Builder {
        Builder { x: 0, y: 0, z: 0 }
    }

    fn set_x(self, x: i32) -> Builder {
        Builder { x: x, y: self.y, z: self.z }
    }

    fn set_y(self, y: i32) -> Builder {
        Builder { x: self.x, y: y, z: self.z }
    }

    fn set_z(self, z: i32) -> Builder {
        Builder { x: self.x, y: self.y, z: z }
    }

    fn sum(&self) -> i32 {
        self.x + self.y + self.z
    }
}

fn main() {
    let b = Builder::new().set_x(10).set_y(20).set_z(30);
    assert_eq!(b.x, 10);
    assert_eq!(b.y, 20);
    assert_eq!(b.z, 30);
    assert_eq!(b.sum(), 60);
}
