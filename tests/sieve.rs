// expect: primes below 100: 25
fn main() {
    let mut is_prime = [1; 100];
    is_prime[0] = 0;
    is_prime[1] = 0;

    for i in 2..100 {
        if is_prime[i] == 1 {
            let mut j = i * 2;
            while j < 100 {
                is_prime[j] = 0;
                j += i;
            }
        }
    }

    let mut count = 0;
    for i in 0..100 {
        if is_prime[i] == 1 {
            count += 1;
        }
    }
    println!("primes below 100: {}", count);
}
