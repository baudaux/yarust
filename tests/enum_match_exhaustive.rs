//@ run-pass
// Test: exhaustive matching on enums

enum Dir { N, S, E, W }

fn opposite(d: Dir) -> Dir {
    match d {
        Dir::N => Dir::S,
        Dir::S => Dir::N,
        Dir::E => Dir::W,
        Dir::W => Dir::E,
    }
}

fn to_int(d: Dir) -> i32 {
    match d {
        Dir::N => 0,
        Dir::S => 1,
        Dir::E => 2,
        Dir::W => 3,
    }
}

fn main() {
    assert_eq!(to_int(Dir::N), 0);
    assert_eq!(to_int(Dir::W), 3);
    assert_eq!(to_int(opposite(Dir::N)), 1);
    assert_eq!(to_int(opposite(Dir::E)), 3);
}
