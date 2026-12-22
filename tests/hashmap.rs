//@ run-pass
use std::collections::HashMap;

fn main() {
    let mut scores: HashMap<i32, i32> = HashMap::new();
    scores.insert(1, 90);
    scores.insert(2, 85);
    scores.insert(3, 92);
    assert_eq!(scores.len(), 3);
    assert_eq!(scores.get(1), 90);
    assert_eq!(scores.get(2), 85);
    assert!(scores.contains_key(1));
    assert!(!scores.contains_key(4));

    scores.insert(1, 95);
    assert_eq!(scores.get(1), 95);
}
