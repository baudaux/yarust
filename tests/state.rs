//@ run-pass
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
    assert_eq!(s.name(), "idle");

    s = s.next();
    assert_eq!(s.name(), "running");

    s = s.next();
    assert_eq!(s.name(), "done");
}
