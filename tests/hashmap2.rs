//@ run-pass
use std::collections::HashMap;

fn main() {
    let mut m: HashMap<i32, i32> = HashMap::new();
    m.insert(1, 90);
    m.insert(2, 85);
    m.insert(3, 92);
    assert_eq!(m.len(), 3);

    let removed = m.remove(2);
    assert_eq!(removed, 85);
    assert_eq!(m.len(), 2);
    assert!(!m.contains_key(2));
    assert_eq!(m.get(1), 90);
}
