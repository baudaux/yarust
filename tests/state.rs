// expect: state: idle
// expect: state: running
// expect: state: done
enum State {
    Idle,
    Running,
    Done,
}

impl State {
    fn name(&self) -> &str {
        match self {
            State::Idle => "idle",
            State::Running => "running",
            State::Done => "done",
        }
    }

    fn next(&self) -> State {
        match self {
            State::Idle => State::Running,
            State::Running => State::Done,
            _ => State::Done,
        }
    }
}

fn main() {
    let mut s = State::Idle;
    println!("state: {}", s.name());

    s = s.next();
    println!("state: {}", s.name());

    s = s.next();
    println!("state: {}", s.name());
}
