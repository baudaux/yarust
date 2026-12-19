// Test: nested struct with method on inner struct
// expect: 60

struct Point {
    x: i32,
    y: i32,
}

impl Point {
    fn sum(&self) -> i32 {
        self.x + self.y
    }
}

struct Line {
    start: Point,
    end: Point,
}

fn main() {
    let line = Line {
        start: Point { x: 10, y: 20 },
        end: Point { x: 30, y: 40 },
    };
    let total = line.start.sum() + line.end.x;
    println!("{}", total);
}
