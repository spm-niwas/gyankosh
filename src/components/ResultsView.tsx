import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bell,
  BellRing,
  BookOpen,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  Search,
  SlidersHorizontal,
  Users
} from 'lucide-react';
import { REPOSITORY_OPTIONS } from '../data/initialData';
import {
  canLoadMorePapers,
  computeRawPaperCount,
  formatRepoStatusBadge,
  getLoadMoreTargets,
  resolvePaperUrl
} from '../utils/researchUtils';
import { Pagination } from './Pagination';
import type {
  ActiveTab,
  OrcidMatch,
  Paper,
  RepoSearchStatus,
  ResultsSubTab,
  SearchQueryOptions,
  SelectedRepos,
  SortOption
} from '../types/gyankosh';

interface ResultsViewProps {
  unifiedQuery: string;
  papers: Paper[];
  filteredPapers: Paper[];
  paginatedPapers: Paper[];
  unifiedOrcidMatches: OrcidMatch[];
  selectedRepos: SelectedRepos;
  isSearching: boolean;
  isLoadingMore: boolean;
  onLoadMorePapers: () => void;
  repoStatuses: RepoSearchStatus[];
  searchProgress: { completed: number; total: number };
  searchOptions: SearchQueryOptions;
  setSearchOptions: React.Dispatch<React.SetStateAction<SearchQueryOptions>>;
  isAlertSaved: boolean;
  onToggleCurrentAlert: () => void;
  onRefineSearch: (nextQuery: string, nextOptions: SearchQueryOptions) => void;
  resultsTab: ResultsSubTab;
  availableYears: number[];
  minAvailableYear: number | null;
  maxAvailableYear: number | null;
  yearFilter: string;
  setYearFilter: (yr: string) => void;
  yearRange: { min: number; max: number } | null;
  setYearRange: (range: { min: number; max: number } | null) => void;
  sourceFilter: string;
  setSourceFilter: (src: string) => void;
  sortBy: SortOption;
  setSortBy: (sort: SortOption) => void;
  oaOnly: boolean;
  setOaOnly: (oa: boolean) => void;
  expandedAbstracts: Record<string, boolean>;
  setExpandedAbstracts: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  papersPage: number;
  setPapersPage: React.Dispatch<React.SetStateAction<number>>;
  briefCartCount: number;
  isInBriefCart: (id: string) => boolean;
  toggleBriefItem: (paper: Paper) => void;
  executeCitedBySearch: (paper: Paper) => void;
  onSelectAuthor: (name: string, orcid?: string) => void;
  onOpenAllResearchers: () => void;
  onCitePaper: (paper: Paper) => void;
  onBack: () => void;
  onNavigate: (tab: ActiveTab) => void;
}

export const ResultsView: React.FC<ResultsViewProps> = ({
  unifiedQuery,
  papers,
  filteredPapers,
  paginatedPapers,
  unifiedOrcidMatches,
  selectedRepos,
  isSearching,
  isLoadingMore,
  onLoadMorePapers,
  repoStatuses,
  searchProgress,
  searchOptions,
  setSearchOptions,
  isAlertSaved,
  onToggleCurrentAlert,
  onRefineSearch,
  resultsTab,
  availableYears,
  minAvailableYear,
  maxAvailableYear,
  yearFilter,
  setYearFilter,
  yearRange,
  setYearRange,
  sourceFilter,
  setSourceFilter,
  sortBy,
  setSortBy,
  oaOnly,
  setOaOnly,
  expandedAbstracts,
  setExpandedAbstracts,
  papersPage,
  setPapersPage,
  briefCartCount,
  isInBriefCart,
  toggleBriefItem,
  executeCitedBySearch,
  onSelectAuthor,
  onOpenAllResearchers,
  onCitePaper,
  onBack,
  onNavigate
}) => {
  const [draftQuery, setDraftQuery] = useState(unifiedQuery);

  useEffect(() => {
    setDraftQuery(unifiedQuery);
  }, [unifiedQuery]);

  const orcidStatus = repoStatuses.find((s) => s.repoId === 'orcid');
  const isOrcidLoading = Boolean(
    selectedRepos.orcid &&
      isSearching &&
      (!orcidStatus || orcidStatus.state === 'loading')
  );
  const hasResearcherRail =
    (resultsTab === 'ALL' || resultsTab === 'RESEARCHERS') &&
    selectedRepos.orcid &&
    (unifiedOrcidMatches.length > 0 || isOrcidLoading);
  const topResearchers = unifiedOrcidMatches.slice(0, 5);
  const rawPaperCount = computeRawPaperCount(repoStatuses);
  const loadMoreTargets = getLoadMoreTargets(repoStatuses, sourceFilter);
  const hasMoreToLoad = canLoadMorePapers(repoStatuses, sourceFilter);
  const activeFilteredStatus =
    sourceFilter !== 'ALL'
      ? repoStatuses.find((s) => s.label === sourceFilter)
      : undefined;

  return (
    <div className="space-y-5">
      {/* Top Navigation & Results Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Search Results for
            </p>
            <h1 className="text-lg sm:text-xl font-bold text-[#0F3D5E] mt-0.5 leading-snug">
              “{unifiedQuery}”
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleCurrentAlert}
              className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                isAlertSaved
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isAlertSaved ? (
                <>
                  <BellRing className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Alert Saved</span>
                </>
              ) : (
                <>
                  <Bell className="w-3.5 h-3.5 text-[#146C94]" />
                  <span>Save Alert</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('brief')}
              className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition tabular-nums whitespace-nowrap"
            >
              <BookmarkCheck className="w-3.5 h-3.5 text-amber-700" />
              <span>Reading List ({briefCartCount})</span>
            </button>

            <button
              type="button"
              onClick={onBack}
              className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          </div>
        </div>

        {/* Inline Search Refinement & Query Operator Controls */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRefineSearch(draftQuery, searchOptions);
          }}
          className="flex flex-col lg:flex-row lg:items-center gap-2 pt-2 border-t border-slate-100"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              aria-label="Refine search query"
              placeholder='Refine with keywords, author:"Name", doi:10.xxx, or 2020..2025'
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#146C94]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-medium cursor-pointer select-none transition ${
                searchOptions.exactPhrase
                  ? 'border-slate-400 bg-slate-200 text-slate-900'
                  : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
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
              aria-label="Boolean mode"
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white p-0.5"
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
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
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
              type="submit"
              disabled={isSearching}
              className="px-4 py-2 rounded-xl bg-[#0B2545] hover:bg-[#146C94] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isSearching && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Update Search</span>
            </button>
          </div>
        </form>

        {/* Live Per-API Streaming Status Strip */}
        {repoStatuses.length > 0 && (
          <div
            aria-label="Live repository search status"
            className="pt-2.5 border-t border-slate-100 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 tabular-nums">
              <div className="inline-flex items-center gap-1.5 font-semibold text-[#0F3D5E]">
                {isSearching || isLoadingMore ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#146C94]" />
                    <span>
                      {isLoadingMore
                        ? `Loading additional papers (${papers.length.toLocaleString()} unique papers${
                            rawPaperCount > papers.length
                              ? ` from ${rawPaperCount.toLocaleString()} raw matches`
                              : ''
                          })...`
                        : `Streaming results (${searchProgress.completed}/${searchProgress.total} APIs done · ${papers.length.toLocaleString()} unique papers${
                            rawPaperCount > papers.length
                              ? ` from ${rawPaperCount.toLocaleString()} raw matches`
                              : ''
                          })`}
                    </span>
                  </>
                ) : (
                  <span>
                    Completed {repoStatuses.length}/{repoStatuses.length} APIs ·{' '}
                    {papers.length.toLocaleString()} unique papers
                    {rawPaperCount > papers.length
                      ? ` (from ${rawPaperCount.toLocaleString()} raw matches)`
                      : ''}
                  </span>
                )}
              </div>
              {sourceFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => {
                    setSourceFilter('ALL');
                    setPapersPage(1);
                  }}
                  className="font-semibold text-[#146C94] hover:underline cursor-pointer"
                >
                  Clear API filter ({sourceFilter})
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {repoStatuses.map((status) => {
                const isPaperRepo = status.repoId !== 'orcid';
                const isActiveFilter = isPaperRepo && sourceFilter === status.label;
                const badgeText = formatRepoStatusBadge(status);

                if (!isPaperRepo) {
                  return (
                    <button
                      key={status.repoId}
                      type="button"
                      disabled={status.state === 'loading' || status.count === 0}
                      onClick={onOpenAllResearchers}
                      title="View matched researcher & author profiles"
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] tabular-nums transition ${
                        status.state === 'loading'
                          ? 'border-sky-200 bg-sky-50 text-sky-800 font-medium'
                          : status.count > 0
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/70 font-medium cursor-pointer'
                            : 'border-slate-200/70 bg-white text-slate-400'
                      }`}
                    >
                      {status.state === 'loading' && (
                        <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                      )}
                      <span>{badgeText}</span>
                    </button>
                  );
                }

                return (
                  <button
                    key={status.repoId}
                    type="button"
                    disabled={status.state === 'loading' || status.count === 0}
                    onClick={() => {
                      setSourceFilter(isActiveFilter ? 'ALL' : status.label);
                      setPapersPage(1);
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] tabular-nums transition ${
                      isActiveFilter
                        ? 'border-slate-400 bg-slate-200 text-slate-900 font-semibold cursor-pointer'
                        : status.state === 'loading'
                          ? 'border-sky-200 bg-sky-50 text-sky-800 font-medium'
                          : status.count > 0
                            ? 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 font-medium cursor-pointer'
                            : 'border-slate-200/70 bg-white text-slate-400'
                    }`}
                  >
                    {status.state === 'loading' && (
                      <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                    )}
                    <span>{badgeText}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Single-Line Unified Filters Strip */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center gap-1 text-slate-500 font-medium mr-0.5">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters:</span>
          </div>

          {availableYears.length >= 10 &&
          minAvailableYear !== null &&
          maxAvailableYear !== null ? (
            <div className="inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 text-slate-700 font-medium tabular-nums">
              <span className="text-slate-600">
                Year:{' '}
                <strong>
                  {yearRange?.min ?? minAvailableYear}–{yearRange?.max ?? maxAvailableYear}
                </strong>
              </span>
              <input
                type="range"
                min={minAvailableYear}
                max={maxAvailableYear}
                step={1}
                value={yearRange?.min ?? minAvailableYear}
                onChange={(e) => {
                  const nextMin = Number(e.target.value);
                  const currentMax = yearRange?.max ?? maxAvailableYear;
                  setYearRange({
                    min: Math.min(nextMin, currentMax),
                    max: currentMax
                  });
                }}
                aria-label="Start Year"
                className="w-20 accent-slate-600 cursor-pointer"
              />
              <span className="text-slate-400">to</span>
              <input
                type="range"
                min={minAvailableYear}
                max={maxAvailableYear}
                step={1}
                value={yearRange?.max ?? maxAvailableYear}
                onChange={(e) => {
                  const nextMax = Number(e.target.value);
                  const currentMin = yearRange?.min ?? minAvailableYear;
                  setYearRange({
                    min: currentMin,
                    max: Math.max(nextMax, currentMin)
                  });
                }}
                aria-label="End Year"
                className="w-20 accent-slate-600 cursor-pointer"
              />
              {yearRange &&
                (yearRange.min > minAvailableYear || yearRange.max < maxAvailableYear) && (
                  <button
                    type="button"
                    onClick={() =>
                      setYearRange({ min: minAvailableYear, max: maxAvailableYear })
                    }
                    className="text-[11px] font-semibold text-[#146C94] hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
            </div>
          ) : (
            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              aria-label="Filter by Year"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium cursor-pointer"
            >
              <option value="ALL">Any Year</option>
              {availableYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  {yr}
                </option>
              ))}
            </select>
          )}

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            aria-label="Filter by API Source"
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium cursor-pointer"
          >
            <option value="ALL">All APIs</option>
            {REPOSITORY_OPTIONS.filter((repo) => repo.id !== 'orcid').map((repo) => (
              <option key={repo.id} value={repo.label}>
                {repo.label}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort Results"
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium cursor-pointer"
          >
            <option value="RELEVANCE">Sort: Relevance</option>
            <option value="CITATIONS">Sort: Most Cited</option>
            <option value="YEAR_DESC">Sort: Newest First</option>
          </select>

          <label
            className={`ml-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-medium cursor-pointer select-none transition ${
              oaOnly
                ? 'border-slate-400 bg-slate-200 text-slate-900'
                : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <input
              type="checkbox"
              checked={oaOnly}
              onChange={(e) => setOaOnly(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-slate-600 cursor-pointer"
            />
            <span>Open Access Only</span>
          </label>
        </div>
      </div>

      {/* Main Two-Column Results Area: Papers (Left) + Hanging Researchers Tab (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div
          className={`space-y-4 min-w-0 ${
            hasResearcherRail ? 'lg:col-span-8' : 'lg:col-span-12'
          }`}
        >
          {/* Compact Mobile Quick-Access Strip so papers stay at the top */}
          {hasResearcherRail && unifiedOrcidMatches.length > 0 && (
            <div className="lg:hidden bg-white rounded-xl border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs shadow-xs">
              <div className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 tabular-nums min-w-0">
                <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">
                  {unifiedOrcidMatches.length} ORCID &amp; OpenAlex Researchers
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenAllResearchers}
                className="font-bold text-[#146C94] hover:underline cursor-pointer shrink-0"
              >
                More ({unifiedOrcidMatches.length}) →
              </button>
            </div>
          )}

          {/* Paper Results Continuous Stream */}
          {(resultsTab === 'ALL' || resultsTab === 'PAPERS') &&
            (isSearching && papers.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
                <Loader2 className="w-8 h-8 text-[#146C94] animate-spin mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  Aggregating &amp; deduplicating records across selected scholarly &amp; institutional APIs...
                </p>
              </div>
            ) : filteredPapers.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
                <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-base font-semibold text-slate-800">
                  No papers match current filters
                </p>
                <p className="text-xs text-slate-500">
                  Try clearing the Open Access toggle, broadening the year range, or searching another WASH keyword.
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 px-5 sm:px-6 py-5 shadow-xs">
            <div className="divide-y divide-slate-200/80">
              {paginatedPapers.map((paper) => {
                const selected = isInBriefCart(paper.id);
                const expanded = Boolean(expandedAbstracts[paper.id]);
                return (
                  <article
                    key={paper.id}
                    className={`py-5 first:pt-1 last:pb-1 transition ${
                      selected ? 'bg-sky-50/40 -mx-3 px-3 rounded-xl' : ''
                    }`}
                  >
                    <div className="space-y-1">
                      <h3 className="text-base sm:text-[17px] font-bold text-[#0F3D5E] leading-snug">
                        <a
                          href={resolvePaperUrl(paper)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline"
                        >
                          {paper.title}
                        </a>
                      </h3>

                      <div className="text-xs sm:text-sm font-medium text-emerald-800">
                        {paper.authors.map((authorName, idx) => (
                          <React.Fragment key={`${paper.id}-author-${idx}`}>
                            {idx > 0 && ', '}
                            <button
                              type="button"
                              onClick={() => onSelectAuthor(authorName, '')}
                              className="hover:underline hover:text-[#0B2545] cursor-pointer text-left"
                              title={`View researcher profile for ${authorName}`}
                            >
                              {authorName}
                            </button>
                          </React.Fragment>
                        ))}
                      </div>

                      <div className="text-xs sm:text-sm text-slate-600 flex flex-wrap items-center gap-x-1.5">
                        <span className="italic text-slate-700">{paper.venue}</span>
                        {paper.year && <span className="tabular-nums">({paper.year})</span>}
                      </div>

                      <div className="pt-0.5">
                        <p
                          className={`text-xs sm:text-sm text-slate-600 leading-relaxed ${
                            expanded ? '' : 'line-clamp-2'
                          }`}
                        >
                          {paper.abstract}
                        </p>
                        {paper.abstract.length > 160 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedAbstracts((prev) => ({
                                ...prev,
                                [paper.id]: !prev[paper.id]
                              }))
                            }
                            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#146C94] hover:underline cursor-pointer"
                          >
                            {expanded ? (
                              <>
                                <ChevronUp className="w-3.5 h-3.5" /> Show Less
                              </>
                            ) : (
                              <>
                                <ChevronDown className="w-3.5 h-3.5" /> Expand Abstract
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <div className="pt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs text-slate-500">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <button
                            type="button"
                            onClick={() => executeCitedBySearch(paper)}
                            disabled={!paper.citations}
                            className={`inline-flex items-center gap-1 font-semibold transition tabular-nums ${
                              paper.citations > 0
                                ? 'text-[#146C94] hover:text-[#0B2545] hover:underline cursor-pointer'
                                : 'text-slate-500 cursor-default'
                            }`}
                            title={
                              paper.citations > 0
                                ? `View papers citing "${paper.title}"`
                                : 'No recorded citations yet'
                            }
                          >
                            <Award className="w-3.5 h-3.5 text-amber-600" />
                            <span>Cited by {paper.citations}</span>
                          </button>
                          <span aria-hidden="true">·</span>
                          <span>Source: {paper.sources.join(', ')}</span>
                          {paper.isOa && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-emerald-700">Open Access</span>
                            </>
                          )}
                          {paper.sources.length > 1 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-amber-700">
                                DOI Deduplicated
                              </span>
                            </>
                          )}
                          {paper.isOa && paper.pdfUrl && (
                            <>
                              <span aria-hidden="true">·</span>
                              <a
                                href={paper.pdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium text-[#146C94] hover:underline inline-flex items-center gap-1"
                              >
                                <span>[PDF]</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </>
                          )}
                          {paper.isOa &&
                            paper.pdfUrl &&
                            paper.doi &&
                            !paper.pdfUrl.toLowerCase().includes(paper.doi.toLowerCase()) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <a
                                  href={`https://doi.org/${paper.doi}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-medium text-[#146C94] hover:underline inline-flex items-center gap-1"
                                >
                                  <span>[DOI]</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </>
                            )}
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => onCitePaper(paper)}
                            className="font-semibold text-[#146C94] hover:text-[#0B2545] hover:underline cursor-pointer"
                          >
                            Cite
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleBriefItem(paper)}
                          className={`ml-auto font-semibold hover:underline cursor-pointer ${
                            selected ? 'text-emerald-700' : 'text-[#0F3D5E]'
                          }`}
                        >
                          {selected ? 'Saved to Reading List' : 'Save to Reading List'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            <Pagination
              totalItems={filteredPapers.length}
              currentPage={papersPage}
              setPage={setPapersPage}
            />

            {(hasMoreToLoad || isLoadingMore) && !isSearching && (
              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-slate-500 tabular-nums">
                  {activeFilteredStatus?.totalAvailable != null &&
                  activeFilteredStatus.totalAvailable > activeFilteredStatus.count
                    ? `${(
                        activeFilteredStatus.totalAvailable -
                        activeFilteredStatus.count
                      ).toLocaleString()} more results available in ${
                        activeFilteredStatus.label
                      }`
                    : loadMoreTargets.length > 0
                      ? `More results available across ${loadMoreTargets.length} ${
                          loadMoreTargets.length === 1 ? 'engine' : 'engines'
                        }`
                      : 'Fetching additional results...'}
                </span>
                <button
                  type="button"
                  onClick={onLoadMorePapers}
                  disabled={isLoadingMore}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-60 text-xs font-semibold text-[#0F3D5E] inline-flex items-center justify-center gap-2 cursor-pointer transition whitespace-nowrap"
                >
                  {isLoadingMore && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#146C94]" />
                  )}
                  <span>
                    {isLoadingMore
                      ? 'Fetching next batch...'
                      : sourceFilter !== 'ALL'
                        ? `Load More from ${sourceFilter}`
                        : 'Load More Papers'}
                  </span>
                </button>
              </div>
            )}
          </div>
        ))}
        </div>

        {/* Sticky Right-Hand Hanging Researcher Tab (Top 5 + More button) */}
        {hasResearcherRail && (
          <aside
            aria-label="ORCID and OpenAlex Researcher Matches"
            className="lg:col-span-4 lg:sticky lg:top-20 bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
              <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5 tabular-nums min-w-0">
                <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate">
                  {unifiedOrcidMatches.length > 0
                    ? `Researcher Matches (${unifiedOrcidMatches.length})`
                    : 'Researcher Matches'}
                </span>
              </h2>
            </div>

            {unifiedOrcidMatches.length === 0 ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-[#146C94]" />
                <span>Searching ORCID &amp; OpenAlex authors...</span>
              </div>
            ) : (
              <>
                <div className="divide-y divide-slate-100">
                  {topResearchers.map((author) => (
                    <div key={author.id} className="py-2.5 first:pt-0.5 last:pb-0.5 space-y-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectAuthor(author.name, author.orcid || '')}
                          className="text-xs sm:text-sm font-bold text-[#0F3D5E] hover:underline text-left cursor-pointer leading-snug line-clamp-1"
                          title={`View profile for ${author.name}`}
                        >
                          {author.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectAuthor(author.name, author.orcid || '')}
                          className="text-[11px] font-semibold text-[#146C94] hover:underline cursor-pointer shrink-0"
                        >
                          Profile
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {author.affiliation}
                      </p>
                      <p className="text-[11px] font-medium text-slate-600 tabular-nums">
                        {author.worksCount} works · h-index: {author.hIndex}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    Showing {topResearchers.length} of {unifiedOrcidMatches.length}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenAllResearchers}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#0F3D5E] cursor-pointer transition whitespace-nowrap"
                  >
                    More ({unifiedOrcidMatches.length}) →
                  </button>
                </div>
              </>
            )}
          </aside>
        )}
      </div>
    </div>
  );
};
