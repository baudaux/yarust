//@ run-pass
enum Direction {
    North,
    South,
    East,
    West,
}

impl Direction {
    fn name(&self) -> &str {
        match self {
            Direction::North => "north",
            Direction::South => "south",
            Direction::East => "east",
            Direction::West => "west",
            _ => "unknown",
        }
    }

    fn opposite(&self) -> i32 {
        match self {
            Direction::North => 1,
            Direction::South => 0,
            Direction::East => 3,
            Direction::West => 2,
            _ => 0,
        }
    }
}

fn main() {
    let d: Direction = Direction::East;
    assert_eq!(d.name(), "east");
    assert_eq!(d.opposite(), 3);
}
