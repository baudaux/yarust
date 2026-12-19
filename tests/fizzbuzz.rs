// expect: 1: 
// expect: 2: 
// expect: 3: Fizz
// expect: 4: 
// expect: 5: Buzz
// expect: 6: Fizz
// expect: 7: 
// expect: 8: 
// expect: 9: Fizz
// expect: 10: Buzz
// expect: 11: 
// expect: 12: Fizz
// expect: 13: 
// expect: 14: 
// expect: 15: FizzBuzz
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
    for i in 1..=15 {
        let fb: &str = fizzbuzz(i);
        println!("{}: {}", i, fb);
    }
}
