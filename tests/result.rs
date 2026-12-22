//@ run-pass
enum Result {
    Ok(i32),
    Err(i32),
}

fn divide(a: i32, b: i32) -> Result {
    if b == 0 {
        Err(-1)
    } else {
        Ok(a / b)
    }
}

fn main() {
    let r1 = Ok(100);
    let r2 = Err(404);

    let mut v1 = 0;
    match r1 {
        Ok(v) => v1 = v,
        Err(e) => {}
    }
    assert_eq!(v1, 100);

    let mut e2 = 0;
    match r2 {
        Ok(v) => {}
        Err(e) => e2 = e,
    }
    assert_eq!(e2, 404);

    let r3 = divide(10, 2);
    let mut ok3 = false;
    if let Ok(v) = r3 {
        ok3 = true;
        assert_eq!(v, 5);
    }
    assert!(ok3);

    let r4 = Err(500);
    let mut err4 = false;
    if let Err(code) = r4 {
        err4 = true;
        assert_eq!(code, 500);
    }
    assert!(err4);
}
