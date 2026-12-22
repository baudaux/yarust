//@ run-pass
// Test: trait with default method implementations

trait Describable {
    fn name(&self) -> &str;

    fn label(&self) -> &str {
        "item"
    }
}

struct Dog;
struct Cat;

impl Describable for Dog {
    fn name(&self) -> &str {
        "dog"
    }
}

impl Describable for Cat {
    fn name(&self) -> &str {
        "cat"
    }

    fn label(&self) -> &str {
        "pet"
    }
}

fn main() {
    let d = Dog;
    let c = Cat;

    assert_eq!(d.name(), "dog");
    assert_eq!(d.label(), "item"); // default
    assert_eq!(c.name(), "cat");
    assert_eq!(c.label(), "pet"); // overridden
}
