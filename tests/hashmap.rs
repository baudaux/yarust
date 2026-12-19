// expect: len = 3
// expect: alice = 90
// expect: bob = 85
// expect: has alice: true
// expect: has dave: false
// expect: updated alice = 95

use std::collections::HashMap;

fn main() {
    let mut scores: HashMap<i32, i32> = HashMap::new();
    scores.insert(1, 90);
    scores.insert(2, 85);
    scores.insert(3, 92);
    println!("len = {}", scores.len());

    println!("alice = {}", scores.get(1));
    println!("bob = {}", scores.get(2));

    if scores.contains_key(1) {
        println!("has alice: true");
    }

    if scores.contains_key(4) {
        println!("has dave: true");
    } else {
        println!("has dave: false");
    }

    // Update existing key
    scores.insert(1, 95);
    println!("updated alice = {}", scores.get(1));
}
