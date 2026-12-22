//@ run-pass
// Test: Option and Result chaining

fn div(a: i32, b: i32) -> Option<i32> {
    if b == 0 { None } else { Some(a / b) }
}

fn safe_sqrt(x: i32) -> Option<i32> {
    if x < 0 { None } else { Some(x) }
}

fn main() {
    // Option chaining
    let a = div(10, 2);
    assert!(a.is_some());
    assert_eq!(a.unwrap(), 5);

    let b = div(10, 0);
    assert!(b.is_none());
    assert_eq!(b.unwrap_or(-1), -1);

    // Nested option checks
    let c = div(100, 5);
    let d = div(c.unwrap(), 4);
    assert_eq!(d.unwrap(), 5);

    // Result
    let ok: Result<i32, i32> = Ok(42);
    assert!(ok.is_ok());

    let err: Result<i32, i32> = Err(404);
    assert!(err.is_err());
}
