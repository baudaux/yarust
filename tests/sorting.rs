//@ run-pass
fn bubble_sort(arr: [i32; 8], len: i32) {
    for i in 0..len {
        for j in 0..len - 1 - i {
            if arr[j] > arr[j + 1] {
                let tmp = arr[j];
                arr[j] = arr[j + 1];
                arr[j + 1] = tmp;
            }
        }
    }
}

fn main() {
    let mut arr = [38, 27, 43, 3, 9, 82, 10, 1];
    bubble_sort(arr, 8);
    assert_eq!(arr[0], 1);
    assert_eq!(arr[1], 3);
    assert_eq!(arr[2], 9);
    assert_eq!(arr[3], 10);
    assert_eq!(arr[4], 27);
    assert_eq!(arr[5], 38);
    assert_eq!(arr[6], 43);
    assert_eq!(arr[7], 82);
}
