//@ run-pass
enum Option {
    None,
    Some(i32),
}

enum Result {
    Ok(i32),
    Err(i32),
}

fn main() {
    let a = Some(42);
    assert_eq!(a.unwrap(), 42);

    let b = Some(42);
    assert_eq!(b.unwrap_or(0), 42);

    let c = None;
    assert_eq!(c.unwrap_or(0), 0);

    let d = Some(1);
    assert!(d.is_some());

    let e = None;
    assert!(e.is_none());

    let f = Ok(100);
    assert!(f.is_ok());

    let g = Err(404);
    assert!(g.is_err());
}
