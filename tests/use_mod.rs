//@ run-pass
mod math;

use math::add;
use math::square;

mod utils {
    pub fn double(x: i32) -> i32 {
        x * 2
    }
}

use utils::double;

fn main() {
    let sum = add(2, 3);
    assert_eq!(sum, 5);

    let prod = math::mul(4, 5);
    assert_eq!(prod, 20);

    let sq = square(6);
    assert_eq!(sq, 36);

    let d = double(50);
    assert_eq!(d, 100);
}
