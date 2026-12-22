//@ run-pass
// Test: Drop ordering — locals dropped in reverse declaration order

static mut DROP_ORDER: [i32; 2] = [0; 2];
static mut DROP_IDX: i32 = 0;

struct Named {
    name: i32,
}

impl Drop for Named {
    fn drop(&mut self) {
        unsafe {
            DROP_ORDER[DROP_IDX] = self.name;
            DROP_IDX += 1;
        }
    }
}

fn main() {
    {
        let a = Named { name: 1 };
        let b = Named { name: 2 };
    }
    unsafe {
        assert_eq!(DROP_IDX, 2);
        assert_eq!(DROP_ORDER[0], 2); // b dropped first
        assert_eq!(DROP_ORDER[1], 1); // a dropped second
    }
}
