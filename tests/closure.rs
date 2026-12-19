// expect: add(3, 4) = 7
// expect: double(5) = 10
// expect: square(6) = 36
// expect: add_offset(42) = 142
// expect: double(add(2, 3)) = 10
fn main() {
    let add = |a: i32, b: i32| a + b;
    let double = |x: i32| x * 2;
    let square = |x: i32| x * x;

    println!("add(3, 4) = {}", add(3, 4));
    println!("double(5) = {}", double(5));
    println!("square(6) = {}", square(6));

    // Closure capturing outer variable
    let offset = 100;
    let add_offset = |x: i32| x + offset;
    println!("add_offset(42) = {}", add_offset(42));

    // Nested closure calls
    println!("double(add(2, 3)) = {}", double(add(2, 3)));
}
