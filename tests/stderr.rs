// expect: stdout message
// expect: stderr message
// expect: done
fn main() {
    println!("stdout message");
    eprintln!("stderr message");
    println!("done");
}
