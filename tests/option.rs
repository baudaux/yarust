//@ run-pass
enum Option {
    None,
    Some(i32),
}

fn main() {
    let a = Some(42);
    let b = None;

    let mut val = 0;
    match a {
        Some(x) => val = x,
        None => {}
    }
    assert_eq!(val, 42);

    let mut is_none = false;
    match b {
        Some(x) => {}
        None => is_none = true,
    }
    assert!(is_none);

    let mut has_val = false;
    if let Some(v) = a {
        has_val = true;
    }
    assert!(has_val);

    let mut has_val_b = false;
    if let Some(v) = b {
        has_val_b = true;
    }
    assert!(!has_val_b);
}
