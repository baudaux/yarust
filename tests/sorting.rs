// expect: 1
// expect: 3
// expect: 9
// expect: 10
// expect: 27
// expect: 38
// expect: 43
// expect: 82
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
    for i in 0..8 {
        println!("{}", arr[i]);
    }
}
