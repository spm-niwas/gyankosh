import test from 'node:test';
import assert from 'node:assert/strict';
import { popNavEntry, pushNavEntry, type NavHistoryEntry } from './navHistory';

test('pushNavEntry pushes entries and avoids consecutive duplicate plain tabs', () => {
  let stack: NavHistoryEntry[] = [];
  stack = pushNavEntry(stack, { tab: 'home' });
  stack = pushNavEntry(stack, { tab: 'results' });
  stack = pushNavEntry(stack, { tab: 'results' });
  assert.deepEqual(
    stack.map((e) => e.tab),
    ['home', 'results']
  );
});

test('pushNavEntry allows consecutive faculty entries when facultySnapshot is provided', () => {
  let stack: NavHistoryEntry[] = [{ tab: 'results' }];
  stack = pushNavEntry(stack, {
    tab: 'faculty',
    facultySnapshot: {
      query: 'Ashok Gadgil',
      orcidInput: '',
      profile: null,
      works: [],
      error: null
    }
  });
  stack = pushNavEntry(stack, {
    tab: 'faculty',
    facultySnapshot: {
      query: 'Piyush Narang',
      orcidInput: '',
      profile: null,
      works: [],
      error: null
    }
  });
  assert.equal(stack.length, 3);
  assert.equal(stack[1].facultySnapshot?.query, 'Ashok Gadgil');
  assert.equal(stack[2].facultySnapshot?.query, 'Piyush Narang');
});

test('popNavEntry restores entries in LIFO order and returns null when empty', () => {
  const initial: NavHistoryEntry[] = [
    { tab: 'home' },
    { tab: 'results' },
    { tab: 'researchers' }
  ];
  const first = popNavEntry(initial);
  assert.equal(first.entry?.tab, 'researchers');
  const second = popNavEntry(first.nextStack);
  assert.equal(second.entry?.tab, 'results');
  const third = popNavEntry(second.nextStack);
  assert.equal(third.entry?.tab, 'home');
  const empty = popNavEntry(third.nextStack);
  assert.equal(empty.entry, null);
  assert.deepEqual(empty.nextStack, []);
});
