//@ run-pass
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
    assert_eq!(x, 0);
    assert_eq!(y, 0);

    // Use struct fields via let destructuring with renaming
    let Point { x: px, y: py } = p2;
    if py == 0 {
        assert_eq!(px, 5);
    }

    let Point { x: qx, y: qy } = p3;
    if qx == 0 {
        assert_eq!(qy, 3);
    }

    let Point { x: rx, y: ry } = p4;
    assert_eq!(rx, 4);
    assert_eq!(ry, 7);

    // Tuple destructuring in match
    let t = (1, 2, 3);
    match t {
        (a, b, c) => {
            assert_eq!(a + b + c, 6);
            assert_eq!(c - a, 2);
        },
    }
}
