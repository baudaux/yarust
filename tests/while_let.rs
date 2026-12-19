// expect: running count = 3
// expect: state is running
// expect: state is not stopped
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
    println!("running count = {}", count);

    // while let with enum
    let s = State::Running;
    if let State::Running = s {
        println!("state is running");
    }
    if let State::Stopped = s {
        println!("state is stopped");
    } else {
        println!("state is not stopped");
    }
}
