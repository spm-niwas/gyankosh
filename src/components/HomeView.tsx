import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Clock,
  HelpCircle,
  Info,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X
} from 'lucide-react';
import {
  REPOSITORY_OPTIONS,
  ROTATING_SEARCH_HINTS,
  SOURCE_BUNDLES
} from '../data/initialData';
import type {
  RepoKey,
  SearchHistoryItem,
  SearchQueryOptions,
  SelectedRepos
} from '../types/gyankosh';

interface HomeViewProps {
  unifiedQuery: string;
  setUnifiedQuery: (q: string) => void;
  searchHintIndex: number;
  selectedRepos: SelectedRepos;
  toggleRepoSelection: (repoId: RepoKey) => void;
  applySourceBundle: (repos: RepoKey[]) => void;
  searchOptions: SearchQueryOptions;
  setSearchOptions: React.Dispatch<React.SetStateAction<SearchQueryOptions>>;
  searchHistory: SearchHistoryItem[];
  isCheckingAlerts: boolean;
  onToggleAlert: (item: SearchHistoryItem) => void;
  onRemoveHistoryItem: (id: string) => void;
  onClearRecentHistory: () => void;
  onCheckSavedAlerts: () => void;
  isSearching: boolean;
  onSearchSubmit: (overrideQuery?: string, overrideOptions?: SearchQueryOptions) => void;
  onClearSearch: () => void;
  onOpenBetaInfo: () => void;
}

const OPERATOR_EXAMPLES = [
  { label: 'author:"Ashok Gadgil"', append: 'author:"Ashok Gadgil"' },
  { label: '2020..2025', append: '2020..2025' },
  { label: 'doi:10.1016/j.watres.2024.121045', append: 'doi:10.1016/j.watres.2024.121045' }
];

export const HomeView: React.FC<HomeViewProps> = ({
  unifiedQuery,
  setUnifiedQuery,
  searchHintIndex,
  selectedRepos,
  toggleRepoSelection,
  applySourceBundle,
  searchOptions,
  setSearchOptions,
  searchHistory,
  isCheckingAlerts,
  onToggleAlert,
  onRemoveHistoryItem,
  onClearRecentHistory,
  onCheckSavedAlerts,
  isSearching,
  onSearchSubmit,
  onClearSearch,
  onOpenBetaInfo
}) => {
  const [showSyntaxHelp, setShowSyntaxHelp] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [showRepoEditor, setShowRepoEditor] = useState(false);

  const selectedCount = useMemo(
    () => REPOSITORY_OPTIONS.filter((r) => selectedRepos[r.id]).length,
    [selectedRepos]
  );

  const activeBundleId = useMemo(() => {
    const selectedKeys = REPOSITORY_OPTIONS.filter((r) => selectedRepos[r.id]).map((r) => r.id);
    if (selectedKeys.length === 0) return 'none';
    const match = SOURCE_BUNDLES.find(
      (b) =>
        b.repos.length === selectedKeys.length &&
        b.repos.every((repoId) => selectedRepos[repoId])
    );
    return match ? match.id : 'custom';
  }, [selectedRepos]);

  const searchingSummaryLabel = useMemo(() => {
    if (selectedCount === REPOSITORY_OPTIONS.length) return 'All';
    if (selectedCount === 0) return 'None';
    const bundle = SOURCE_BUNDLES.find((b) => b.id === activeBundleId);
    if (bundle) return bundle.label;
    return `${selectedCount} of ${REPOSITORY_OPTIONS.length} sources`;
  }, [selectedCount, activeBundleId]);

  const savedAlerts = useMemo(
    () => searchHistory.filter((item) => item.isAlert),
    [searchHistory]
  );
  const recentSearches = useMemo(
    () => searchHistory.filter((item) => !item.isAlert),
    [searchHistory]
  );
  const totalNewAlertMatches = useMemo(
    () => savedAlerts.reduce((sum, item) => sum + (item.newCount || 0), 0),
    [savedAlerts]
  );

  const appendOperatorExample = (snippet: string) => {
    const trimmed = unifiedQuery.trim();
    const next = trimmed ? `${trimmed} ${snippet}` : snippet;
    setUnifiedQuery(next);
  };

  return (
    <div className="flex-1 flex flex-col justify-center min-h-[calc(100vh-10rem)] w-full max-w-4xl mx-auto py-8">
      <section className="no-print space-y-5">
        <div className="text-center max-w-2xl mx-auto">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0B2545] inline-flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
            <span>Knowledge Search</span>
            <span className="inline-flex items-center gap-1 align-middle">
              <span className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold uppercase tracking-wider leading-tight">
                Beta
              </span>
              <button
                type="button"
                onClick={onOpenBetaInfo}
                aria-label="Knowledge Search Beta information and disclaimer"
                title="Beta information & disclaimer"
                className="p-1 rounded-full text-slate-500 hover:text-[#0B2545] hover:bg-slate-200/70 transition cursor-pointer inline-flex items-center justify-center"
              >
                <Info className="w-4 h-4" />
              </button>
            </span>
          </h1>
        </div>

        <div className="w-full max-w-3xl mx-auto space-y-3.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit();
            }}
            className="max-w-2xl mx-auto flex flex-col sm:flex-row gap-2 bg-white p-2 rounded-2xl border border-slate-200/90 shadow-md focus-within:border-[#0B2545]/50 focus-within:ring-4 focus-within:ring-[#0B2545]/5 transition"
          >
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={unifiedQuery}
                onChange={(e) => setUnifiedQuery(e.target.value)}
                placeholder={ROTATING_SEARCH_HINTS[searchHintIndex]}
                aria-label="Knowledge search query"
                className="w-full pl-11 pr-9 py-3 rounded-xl bg-transparent focus:outline-none text-sm sm:text-base text-slate-900 placeholder:text-slate-400"
              />
              {unifiedQuery && (
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={isSearching}
              className="px-6 py-3 rounded-xl bg-[#0B2545] hover:bg-[#146C94] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer shrink-0 whitespace-nowrap"
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Searching</span>
                </>
              ) : (
                <span>Search</span>
              )}
            </button>
          </form>

          {/* Query Refinement Controls: Exact Phrase, Boolean AND/OR, Syntax & Recent/Alerts */}
          <div className="max-w-2xl mx-auto flex flex-wrap items-center justify-center gap-2 text-xs">
            <label
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer select-none font-medium transition ${
                searchOptions.exactPhrase
                  ? 'border-slate-400 bg-slate-200 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <input
                type="checkbox"
                checked={searchOptions.exactPhrase}
                onChange={(e) =>
                  setSearchOptions((prev) => ({
                    ...prev,
                    exactPhrase: e.target.checked
                  }))
                }
                className="w-3.5 h-3.5 rounded accent-slate-600 cursor-pointer"
              />
              <span>Exact Phrase</span>
            </label>

            <div
              role="group"
              aria-label="Boolean operator"
              className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5"
            >
              {(['AND', 'OR'] as const).map((op) => {
                const active = searchOptions.booleanMode === op;
                return (
                  <button
                    key={op}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setSearchOptions((prev) => ({ ...prev, booleanMode: op }))
                    }
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer ${
                      active
                        ? 'bg-slate-200 text-slate-900'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {op}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-expanded={showSyntaxHelp}
              onClick={() => setShowSyntaxHelp((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer transition ${
                showSyntaxHelp
                  ? 'border-slate-400 bg-slate-200 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Operators</span>
            </button>

            <button
              type="button"
              aria-expanded={showHistoryDrawer}
              onClick={() => setShowHistoryDrawer((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium cursor-pointer transition tabular-nums ${
                showHistoryDrawer
                  ? 'border-slate-400 bg-slate-200 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                History &amp; Alerts
                {searchHistory.length > 0 ? ` (${searchHistory.length})` : ''}
              </span>
              {totalNewAlertMatches > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                  +{totalNewAlertMatches}
                </span>
              )}
            </button>
          </div>

          {/* Inline Query Operators Syntax Tip */}
          {showSyntaxHelp && (
            <div className="max-w-2xl mx-auto bg-white rounded-xl border border-slate-200 p-3 text-xs text-slate-600 shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">
                  Supported query operators (click to insert):
                </span>
                <button
                  type="button"
                  onClick={() => setShowSyntaxHelp(false)}
                  aria-label="Close operator syntax help"
                  className="p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {OPERATOR_EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => appendOperatorExample(ex.append)}
                    className="px-2 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 font-mono text-[11px] text-[#0F3D5E] cursor-pointer transition"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Source Presets ("Quick Bundles") */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 text-xs">
            <span className="text-slate-500 font-semibold mr-1">Presets:</span>
            {SOURCE_BUNDLES.map((bundle) => {
              const active = activeBundleId === bundle.id;
              return (
                <button
                  key={bundle.id}
                  type="button"
                  title={bundle.description}
                  aria-pressed={active}
                  onClick={() => applySourceBundle(bundle.repos)}
                  className={`px-2.5 py-1 rounded-lg border text-xs transition cursor-pointer ${
                    active
                      ? 'border-slate-400 bg-slate-200 text-slate-900 font-semibold'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 font-medium'
                  }`}
                >
                  {bundle.label}
                </button>
              );
            })}
          </div>

          {/* Compact Searching Summary + Collapsible Engine Selector */}
          <div className="flex items-center justify-center gap-1.5 text-xs text-slate-600">
            <span>
              Searching:{' '}
              <strong className="font-semibold text-slate-800">
                {searchingSummaryLabel}
              </strong>
            </span>
            <button
              type="button"
              aria-expanded={showRepoEditor}
              onClick={() => setShowRepoEditor((prev) => !prev)}
              className="font-semibold text-[#146C94] hover:text-[#0B2545] hover:underline cursor-pointer"
            >
              ({showRepoEditor ? 'Done' : 'Edit'})
            </button>
          </div>

          {showRepoEditor && (
            <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <span className="text-xs font-bold uppercase tracking-wider text-[#0F3D5E] tabular-nums">
                  Select Engines ({selectedCount}/{REPOSITORY_OPTIONS.length})
                </span>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      applySourceBundle(REPOSITORY_OPTIONS.map((r) => r.id))
                    }
                    className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-[#0F3D5E] cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => applySourceBundle([])}
                    className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-600 cursor-pointer"
                  >
                    Clear All
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRepoEditor(false)}
                    aria-label="Close engine selector"
                    className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-2.5">
                {REPOSITORY_OPTIONS.map((repo) => {
                  const checked = Boolean(selectedRepos[repo.id]);
                  return (
                    <label
                      key={repo.id}
                      className={`inline-flex items-center gap-1.5 text-xs cursor-pointer select-none transition ${
                        checked
                          ? 'text-slate-800 hover:text-slate-950 font-medium'
                          : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRepoSelection(repo.id)}
                        className="w-3.5 h-3.5 rounded border-slate-300 accent-slate-600 focus:ring-0 cursor-pointer shrink-0"
                      />
                      <span className="truncate">{repo.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Search History & Saved Alerts Drawer */}
          {showHistoryDrawer && (
            <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F3D5E]">
                  <BellRing className="w-4 h-4 text-amber-600" />
                  <span>Saved Alerts &amp; Recent Searches</span>
                </div>
                <div className="flex items-center gap-2">
                  {savedAlerts.length > 0 && (
                    <button
                      type="button"
                      disabled={isCheckingAlerts}
                      onClick={onCheckSavedAlerts}
                      className="px-2.5 py-1 rounded-lg bg-[#0F3D5E] hover:bg-[#146C94] disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {isCheckingAlerts ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3 h-3" />
                      )}
                      <span>Check Alerts</span>
                    </button>
                  )}
                  {recentSearches.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearRecentHistory}
                      className="px-2 py-1 rounded-lg text-[11px] font-medium text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                    >
                      Clear Recent
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowHistoryDrawer(false)}
                    aria-label="Close history and alerts"
                    className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {searchHistory.length === 0 ? (
                <p className="text-xs text-slate-500 py-2 text-center">
                  Your recent searches and saved topic alerts will appear here after your first query.
                </p>
              ) : (
                <div className="space-y-3">
                  {savedAlerts.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                        Saved Alerts ({savedAlerts.length})
                      </p>
                      <div className="divide-y divide-slate-100 border border-amber-200/80 rounded-xl bg-amber-50/30">
                        {savedAlerts.map((item) => (
                          <div
                            key={item.id}
                            className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                onSearchSubmit(item.query, {
                                  exactPhrase: item.exactPhrase,
                                  booleanMode: item.booleanMode
                                })
                              }
                              className="flex-1 text-left font-semibold text-[#0F3D5E] hover:underline truncate cursor-pointer"
                            >
                              {item.query}
                              {item.exactPhrase ? ' (Exact)' : ''}
                            </button>
                            <div className="flex items-center gap-2 shrink-0 tabular-nums">
                              {item.newCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                                  +{item.newCount} new
                                </span>
                              )}
                              <span className="text-[11px] text-slate-500">
                                {item.resultCount} results
                              </span>
                              <button
                                type="button"
                                onClick={() => onToggleAlert(item)}
                                title="Remove alert"
                                aria-label={`Remove alert for ${item.query}`}
                                className="p-1 rounded text-amber-700 hover:bg-amber-100 cursor-pointer"
                              >
                                <BellRing className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {recentSearches.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Recent Searches ({recentSearches.length})
                      </p>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                        {recentSearches.map((item) => (
                          <div
                            key={item.id}
                            className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                onSearchSubmit(item.query, {
                                  exactPhrase: item.exactPhrase,
                                  booleanMode: item.booleanMode
                                })
                              }
                              className="flex-1 text-left font-medium text-slate-800 hover:text-[#0F3D5E] hover:underline truncate cursor-pointer"
                            >
                              {item.query}
                              {item.exactPhrase ? ' (Exact)' : ''}
                            </button>
                            <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                              <span className="text-[11px] text-slate-500 mr-1">
                                {item.resultCount} results
                              </span>
                              <button
                                type="button"
                                onClick={() => onToggleAlert(item)}
                                title="Save as search alert"
                                aria-label={`Save alert for ${item.query}`}
                                className="p-1 rounded text-slate-400 hover:text-amber-700 hover:bg-amber-50 cursor-pointer"
                              >
                                <Bell className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveHistoryItem(item.id)}
                                title="Remove from history"
                                aria-label={`Remove ${item.query} from history`}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
