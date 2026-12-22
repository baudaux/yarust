//@ run-pass
fn fizzbuzz(n: i32) -> &str {
    if n % 15 == 0 {
        return "FizzBuzz";
    }
    if n % 3 == 0 {
        return "Fizz";
    }
    if n % 5 == 0 {
        return "Buzz";
    }
    return "";
}

fn main() {
    assert_eq!(fizzbuzz(1), "");
    assert_eq!(fizzbuzz(3), "Fizz");
    assert_eq!(fizzbuzz(5), "Buzz");
    assert_eq!(fizzbuzz(15), "FizzBuzz");
    assert_eq!(fizzbuzz(6), "Fizz");
    assert_eq!(fizzbuzz(10), "Buzz");
}
