//@ run-pass
enum Result {
    Ok(i32),
    Err(i32),
}

fn divide(a: i32, b: i32) -> Result {
    if b == 0 {
        Err(0)
    } else {
        Ok(a / b)
    }
}

fn try_divide(a: i32, b: i32) -> Result {
    let val = divide(a, b)?;
    Ok(val)
}

fn nested_try(a: i32, b: i32, c: i32) -> Result {
    let x = divide(a, b)?;
    let y = divide(x, c)?;
    Ok(y)
}

fn main() {
    let mut v1 = 0;
    if let Ok(v) = try_divide(10, 2) {
        v1 = v;
    }
    assert_eq!(v1, 5);

    let mut is_err = false;
    if let Err(e) = try_divide(10, 0) {
        is_err = true;
    }
    assert!(is_err);

    let mut v3 = 0;
    if let Ok(v) = nested_try(100, 2, 5) {
        v3 = v;
    }
    assert_eq!(v3, 10);

    let mut is_err4 = false;
    if let Err(e) = nested_try(100, 0, 5) {
        is_err4 = true;
    }
    assert!(is_err4);
}
