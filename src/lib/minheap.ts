/**
 * Binary min-heap. Used by Dijkstra with lazy deletion: outdated entries are
 * left in the heap and skipped when popped (which the visualization shows
 * deliberately — it is how real implementations often work).
 */
export class MinHeap<T> {
  private items: T[] = [];

  constructor(private readonly compare: (a: T, b: T) => number) {}

  get size(): number {
    return this.items.length;
  }

  peek(): T | undefined {
    return this.items[0];
  }

  push(item: T): void {
    this.items.push(item);
    this.siftUp(this.items.length - 1);
  }

  pop(): T | undefined {
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0 && last !== undefined) {
      this.items[0] = last;
      this.siftDown(0);
    }
    return top;
  }

  /** Snapshot of the heap's internal array (index 0 is the minimum). */
  toArray(): T[] {
    return [...this.items];
  }

  private siftUp(i: number): void {
    const item = this.items[i] as T;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      const p = this.items[parent] as T;
      if (this.compare(item, p) >= 0) break;
      this.items[i] = p;
      i = parent;
    }
    this.items[i] = item;
  }

  private siftDown(i: number): void {
    const n = this.items.length;
    const item = this.items[i] as T;
    for (;;) {
      let smallest = i;
      let smallestItem = item;
      for (const child of [2 * i + 1, 2 * i + 2]) {
        if (child < n && this.compare(this.items[child] as T, smallestItem) < 0) {
          smallest = child;
          smallestItem = this.items[child] as T;
        }
      }
      if (smallest === i) break;
      this.items[i] = smallestItem;
      this.items[smallest] = item;
      i = smallest;
    }
  }
}
