// expect: ok: 100
// expect: err: 404
// expect: success!
// expect: fail: 500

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

    match r1 {
        Ok(v) => println!("ok: {}", v),
        Err(e) => println!("err: {}", e),
    }

    match r2 {
        Ok(v) => println!("ok: {}", v),
        Err(e) => println!("err: {}", e),
    }

    let r3 = divide(10, 2);
    if let Ok(v) = r3 {
        println!("success!");
    }

    let r4 = Err(500);
    if let Err(code) = r4 {
        println!("fail: {}", code);
    }
}
