// expect: first div of 15 = 3
// expect: first div of 7 = 7
// expect: first div of 100 = 2
fn find_first_div(n: i32) -> i32 {
    let mut i: i32 = 2;
    loop {
        if n % i == 0 {
            break i;
        }
        i += 1;
        if i > n {
            break 0;
        }
    }
}

fn main() {
    println!("first div of 15 = {}", find_first_div(15));
    println!("first div of 7 = {}", find_first_div(7));
    println!("first div of 100 = {}", find_first_div(100));
}
