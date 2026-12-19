// expect: len = 5
// expect: 1
// expect: 2
// expect: 3
// expect: 4
// expect: 5
// expect: after push: 6
// expect: total = 21

fn main() {
    let mut v = vec![1, 2, 3, 4, 5];
    println!("len = {}", v.len());

    let mut i = 0;
    while i < v.len() {
        println!("{}", v[i]);
        i = i + 1;
    }

    v.push(6);
    println!("after push: {}", v.len());

    let mut total = 0;
    i = 0;
    while i < v.len() {
        total = total + v[i];
        i = i + 1;
    }
    println!("total = {}", total);
}
