// expect: yes
fn main() {
    let check = |x: i32| x > 0;
    let result = match 1 {
        n if check(n) => 1,
        _ => 0,
    };
    if result == 1 {
        println!("yes");
    } else {
        println!("no");
    }
}
