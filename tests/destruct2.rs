// expect: origin
// expect: on x-axis at 5
// expect: on y-axis at 3
// expect: at (4, 7)
// expect: sum = 6
// expect: diff = 2

struct Point {
    x: i32,
    y: i32,
}

fn main() {
    let p1 = Point { x: 0, y: 0 };
    let p2 = Point { x: 5, y: 0 };
    let p3 = Point { x: 0, y: 3 };
    let p4 = Point { x: 4, y: 7 };

    // Struct destructuring in let
    let Point { x, y } = p1;
    if x == 0 && y == 0 {
        println!("origin");
    }

    // Use struct fields via let destructuring with renaming
    let Point { x: px, y: py } = p2;
    if py == 0 {
        println!("on x-axis at {}", px);
    }

    let Point { x: qx, y: qy } = p3;
    if qx == 0 {
        println!("on y-axis at {}", qy);
    }

    let Point { x: rx, y: ry } = p4;
    println!("at ({}, {})", rx, ry);

    // Tuple destructuring in match
    let t = (1, 2, 3);
    match t {
        (a, b, c) => {
            println!("sum = {}", a + b + c);
            println!("diff = {}", c - a);
        },
    }
}
