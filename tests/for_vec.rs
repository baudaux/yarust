// expect: 10
// expect: 20
// expect: 30
// expect: sum = 60
// expect: a
// expect: b
// expect: c

fn main() {
    let v = vec![10, 20, 30];
    for x in v {
        println!("{}", x);
    }

    let mut sum = 0;
    let v2 = vec![10, 20, 30];
    for x in v2 {
        sum = sum + x;
    }
    println!("sum = {}", sum);

    let arr = [1, 2, 3];
    for x in arr {
        let c = x + 96;
        if c == 97 {
            println!("a");
        }
        if c == 98 {
            println!("b");
        }
        if c == 99 {
            println!("c");
        }
    }
}
