// expect: yes
fn foo(s: &i32) -> bool {
    match s {
        &3 => true,
        _ => false,
    }
}

fn main() {
    let x = 3;
    if foo(&x) {
        println!("yes");
    } else {
        println!("no");
    }
}
