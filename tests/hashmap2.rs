// expect: len = 3
// expect: removed: 85
// expect: len after remove = 2
// expect: has bob: false
// expect: alice still: 90

use std::collections::HashMap;

fn main() {
    let mut m: HashMap<i32, i32> = HashMap::new();
    m.insert(1, 90);
    m.insert(2, 85);
    m.insert(3, 92);
    println!("len = {}", m.len());

    let removed = m.remove(2);
    println!("removed: {}", removed);
    println!("len after remove = {}", m.len());

    if m.contains_key(2) {
        println!("has bob: true");
    } else {
        println!("has bob: false");
    }

    println!("alice still: {}", m.get(1));
}
