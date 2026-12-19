// expect: unwrap = 42
// expect: unwrap_or some = 42
// expect: unwrap_or none = 0
// expect: is_some = true
// expect: is_none = true
// expect: is_ok = true
// expect: is_err = true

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
    println!("unwrap = {}", a.unwrap());

    let b = Some(42);
    println!("unwrap_or some = {}", b.unwrap_or(0));

    let c = None;
    println!("unwrap_or none = {}", c.unwrap_or(0));

    let d = Some(1);
    if d.is_some() {
        println!("is_some = true");
    }

    let e = None;
    if e.is_none() {
        println!("is_none = true");
    }

    let f = Ok(100);
    if f.is_ok() {
        println!("is_ok = true");
    }

    let g = Err(404);
    if g.is_err() {
        println!("is_err = true");
    }
}
