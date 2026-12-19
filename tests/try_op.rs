// expect: divide ok: 5
// expect: divide err: 0
// expect: nested ok: 10
// expect: nested err: 0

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
    let r1 = try_divide(10, 2);
    if let Ok(v) = r1 {
        println!("divide ok: {}", v);
    }

    let r2 = try_divide(10, 0);
    if let Err(e) = r2 {
        println!("divide err: {}", e);
    } else {
        println!("divide err: unexpected ok");
    }

    let r3 = nested_try(100, 2, 5);
    if let Ok(v) = r3 {
        println!("nested ok: {}", v);
    }

    let r4 = nested_try(100, 0, 5);
    if let Err(e) = r4 {
        println!("nested err: {}", e);
    } else {
        println!("nested err: unexpected ok");
    }
}
