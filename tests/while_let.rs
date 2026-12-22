//@ run-pass
enum State {
    Running,
    Paused,
    Stopped,
}

fn main() {
    let states = [1, 1, 1, 0];
    let mut i = 0;
    let mut count = 0;

    while let 1 = states[i] {
        count = count + 1;
        i = i + 1;
    }
    assert_eq!(count, 3);

    let s = State::Running;
    let mut is_running = false;
    if let State::Running = s {
        is_running = true;
    }
    assert!(is_running);

    let mut is_stopped = false;
    if let State::Stopped = s {
        is_stopped = true;
    }
    assert!(!is_stopped);
}
