//@ run-pass
// Test: Drop at scope exit — inner block drops before outer continues

static mut INNER_DROPPED: bool = false;
static mut OUTER_DROPPED: bool = false;

struct Guard {
    id: i32,
}

impl Drop for Guard {
    fn drop(&mut self) {
        unsafe {
            if self.id == 1 {
                OUTER_DROPPED = true;
            } else {
                INNER_DROPPED = true;
            }
        }
    }
}

fn main() {
    let outer = Guard { id: 1 };
    {
        let inner = Guard { id: 2 };
        unsafe { assert!(!INNER_DROPPED); }
    }
    // inner dropped at end of block, outer still alive
    unsafe {
        assert!(INNER_DROPPED);
        assert!(!OUTER_DROPPED);
    }
}
