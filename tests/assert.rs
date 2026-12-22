//@ run-pass
struct Point { x: i32, y: i32 }

enum Color { Red, Green, Blue }

fn add(a: i32, b: i32) -> i32 { a + b }
fn double(x: i32) -> i32 { x * 2 }

fn color_val(c: Color) -> i32 {
    match c {
        Color::Red => 0,
        Color::Green => 1,
        Color::Blue => 2,
        _ => -1,
    }
}

fn main() {
    // i32
    assert!(1 + 1 == 2);
    assert!(10 > 5);
    assert_eq!(add(3, 4), 7);
    assert_eq!(2 * 3, 6);
    let x: i32 = 42;
    assert!(x == 42);
    assert_eq!(x, 42);

    // i64
    let a: i64 = 1000000000i64;
    let b: i64 = 2000000000i64;
    assert_eq!(a + b, 3000000000i64);
    assert!(a < b);

    // f64
    let f: f64 = 3.14;
    assert!(f > 3.0);
    assert!(f < 4.0);
    assert_eq!(2.5, 2.5);

    // f32
    let g: f32 = 2.5f32;
    assert!(g > 2.0f32);
    assert!(g < 3.0f32);
    assert_eq!(1.0f32, 1.0f32);

    // bool
    assert!(true);
    assert!(!false);
    let flag = true;
    assert!(flag);

    // u8
    let byte: u8 = 255;
    assert_eq!(byte, 255);

    // u32
    let u: u32 = 100;
    assert_eq!(u, 100);

    // &str
    let s: &str = "hello";
    assert_eq!(s, "hello");
    assert_eq!("world", "world");

    // String
    let owned = String::from("test");
    assert_eq!(owned, "test");

    // Struct fields
    let p = Point { x: 3, y: 4 };
    assert_eq!(p.x, 3);
    assert_eq!(p.y, 4);
    assert!(p.x + p.y == 7);

    // Enum via match
    assert_eq!(color_val(Color::Red), 0);
    assert_eq!(color_val(Color::Blue), 2);

    // References
    let val = 42;
    let r = &val;
    assert_eq!(*r, 42);

    // Mutable references
    let mut m = 10;
    let mr = &mut m;
    *mr = 20;
    assert_eq!(*mr, 20);

    // Function pointers
    let fp = double;
    assert_eq!(fp(5), 10);

    // Closures
    let cl = |a: i32, b: i32| a + b;
    assert_eq!(cl(3, 4), 7);

    // Box
    let bx = Box::new(99);
    assert_eq!(*bx, 99);

    // Array
    let arr = [10, 20, 30];
    assert_eq!(arr[0], 10);
    assert_eq!(arr[2], 30);
    assert_eq!(arr.len(), 3);
    assert!(arr[0] + arr[1] + arr[2] == 60);

    // Tuple
    let t = (1, 2, 3);
    assert_eq!(t.0, 1);
    assert_eq!(t.2, 3);

    // Vec
    let mut v = vec![5, 10, 15];
    assert_eq!(v.len(), 3);
    assert_eq!(v[1], 10);
    v.push(20);
    assert_eq!(v.len(), 4);

    // Option
    let some = Some(42);
    assert!(some.is_some());
    assert_eq!(some.unwrap(), 42);
    let none: Option = None;
    assert!(none.is_none());

    // Nested function calls
    assert!(double(5) == 10);
    assert_eq!(double(double(3)), 12);
}
