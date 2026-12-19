// expect: 2 + 3 = 5
// expect: 4 * 5 = 20
// expect: 6 squared = 36
// expect: inline: 100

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
    println!("2 + 3 = {}", sum);

    let prod = math::mul(4, 5);
    println!("4 * 5 = {}", prod);

    let sq = square(6);
    println!("6 squared = {}", sq);

    let d = double(50);
    println!("inline: {}", d);
}
