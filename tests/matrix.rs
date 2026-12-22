//@ run-pass
struct Matrix {
    data: [i32; 9],
    rows: i32,
    cols: i32,
}

impl Matrix {
    fn new() -> Matrix {
        Matrix { data: [0; 9], rows: 3, cols: 3 }
    }

    fn get(&self, r: i32, c: i32) -> i32 {
        self.data[r * self.cols + c]
    }

    fn set(&self, r: i32, c: i32, val: i32) {
        self.data[r * self.cols + c] = val;
    }

    fn trace(&self) -> i32 {
        let mut sum = 0;
        let mut i = 0;
        while i < self.rows {
            sum = sum + self.get(i, i);
            i = i + 1;
        }
        sum
    }
}

fn main() {
    let m = Matrix::new();
    m.set(0, 0, 1);
    m.set(0, 1, 2);
    m.set(0, 2, 3);
    m.set(1, 0, 4);
    m.set(1, 1, 5);
    m.set(1, 2, 6);
    m.set(2, 0, 7);
    m.set(2, 1, 8);
    m.set(2, 2, 9);

    assert_eq!(m.get(0, 0), 1);
    assert_eq!(m.get(1, 1), 5);
    assert_eq!(m.get(2, 2), 9);
    assert_eq!(m.trace(), 15);
}
