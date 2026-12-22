//@ run-pass
fn sum(arr: [i32; 5]) -> i32 {
    let mut total = 0;
    let mut i = 0;
    while i < arr.len() {
        total = total + arr[i];
        i = i + 1;
    }
    total
}

fn main() {
    let a = [10, 20, 30];
    assert_eq!(a.len(), 3);

    let b = [0; 8];
    assert_eq!(b.len(), 8);

    let c = [1, 2, 3, 4, 5];
    assert_eq!(sum(c), 15);
}
