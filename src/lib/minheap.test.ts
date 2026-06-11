import { describe, expect, it } from 'vitest';
import { MinHeap } from './minheap';

describe('MinHeap', () => {
  it('pops items in comparator order', () => {
    const heap = new MinHeap<number>((a, b) => a - b);
    for (const x of [5, 3, 8, 1, 9, 2, 7, 4, 6, 0]) heap.push(x);
    const out = [];
    while (heap.size > 0) out.push(heap.pop());
    expect(out).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('handles interleaved push/pop and duplicates', () => {
    const heap = new MinHeap<number>((a, b) => a - b);
    heap.push(4);
    heap.push(4);
    heap.push(1);
    expect(heap.pop()).toBe(1);
    heap.push(0);
    heap.push(2);
    expect(heap.pop()).toBe(0);
    expect(heap.pop()).toBe(2);
    expect(heap.pop()).toBe(4);
    expect(heap.pop()).toBe(4);
    expect(heap.pop()).toBeUndefined();
    expect(heap.peek()).toBeUndefined();
  });

  it('sorts large random sequences correctly (matches Array.sort)', () => {
    const heap = new MinHeap<number>((a, b) => a - b);
    const values = Array.from({ length: 1000 }, (_, i) => (i * 7919) % 257);
    for (const v of values) heap.push(v);
    const out: number[] = [];
    while (heap.size > 0) out.push(heap.pop()!);
    expect(out).toEqual([...values].sort((a, b) => a - b));
  });

  it('toArray returns a defensive copy with the minimum at index 0', () => {
    const heap = new MinHeap<number>((a, b) => a - b);
    [3, 1, 2].forEach((v) => heap.push(v));
    const snapshot = heap.toArray();
    expect(snapshot[0]).toBe(1);
    snapshot[0] = 999;
    expect(heap.peek()).toBe(1);
  });
});
