import type {
  ActiveTab,
  Paper,
  ResearcherProfile,
  ResultsSnapshot
} from '../types/gyankosh';

export interface FacultySnapshot {
  query: string;
  orcidInput: string;
  profile: ResearcherProfile | null;
  works: Paper[];
  error: string | null;
}

export interface NavHistoryEntry {
  tab: ActiveTab;
  resultsSnapshot?: ResultsSnapshot;
  facultySnapshot?: FacultySnapshot;
}

const MAX_NAV_STACK_LENGTH = 20;

export function pushNavEntry(
  stack: NavHistoryEntry[],
  entry: NavHistoryEntry
): NavHistoryEntry[] {
  const top = stack[stack.length - 1];
  if (
    top &&
    top.tab === entry.tab &&
    !entry.resultsSnapshot &&
    !entry.facultySnapshot &&
    !top.resultsSnapshot &&
    !top.facultySnapshot
  ) {
    return stack;
  }
  const next = [...stack, entry];
  if (next.length > MAX_NAV_STACK_LENGTH) {
    return next.slice(next.length - MAX_NAV_STACK_LENGTH);
  }
  return next;
}

export function popNavEntry(stack: NavHistoryEntry[]): {
  entry: NavHistoryEntry | null;
  nextStack: NavHistoryEntry[];
} {
  if (stack.length === 0) {
    return { entry: null, nextStack: [] };
  }
  const entry = stack[stack.length - 1];
  return {
    entry,
    nextStack: stack.slice(0, -1)
  };
}
