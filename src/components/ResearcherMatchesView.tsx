import React, { useMemo, useState } from 'react';
import { ArrowLeft, ExternalLink, Search, Users, X } from 'lucide-react';
import { ITEMS_PER_PAGE } from '../data/initialData';
import type { OrcidMatch } from '../types/gyankosh';
import { filterOrcidMatches } from '../utils/researchUtils';
import { Pagination } from './Pagination';

interface ResearcherMatchesViewProps {
  unifiedQuery: string;
  matches: OrcidMatch[];
  currentPage: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  onSelectAuthor: (name: string, orcid?: string) => void;
  onOpenResearcherLookup: () => void;
  onBackToResults: () => void;
}

export const ResearcherMatchesView: React.FC<ResearcherMatchesViewProps> = ({
  unifiedQuery,
  matches,
  currentPage,
  setPage,
  onSelectAuthor,
  onOpenResearcherLookup,
  onBackToResults
}) => {
  const [filterText, setFilterText] = useState('');

  const filteredMatches = useMemo(
    () => filterOrcidMatches(matches, filterText),
    [matches, filterText]
  );

  const paginatedMatches = useMemo(
    () =>
      filteredMatches.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
      ),
    [filteredMatches, currentPage]
  );

  return (
    <div className="space-y-5">
      {/* Header & Navigation Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>ORCID &amp; OpenAlex Researcher Matches</span>
            </p>
            <h1 className="text-lg sm:text-xl font-bold text-[#0F3D5E] mt-0.5 leading-snug tabular-nums">
              {matches.length} Researchers for “{unifiedQuery}”
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenResearcherLookup}
              className="px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#146C94] cursor-pointer whitespace-nowrap"
            >
              Open Researcher Tracker →
            </button>
            <button
              type="button"
              onClick={onBackToResults}
              className="px-3.5 py-2 rounded-xl bg-[#0B2545] hover:bg-[#146C94] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          </div>
        </div>

        {/* Local Researcher Directory Filter */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => {
              setFilterText(e.target.value);
              setPage(1);
            }}
            aria-label="Filter researcher matches"
            placeholder="Filter by researcher name, institution, or ORCID iD..."
            className="w-full pl-9 pr-9 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#146C94]"
          />
          {filterText && (
            <button
              type="button"
              onClick={() => {
                setFilterText('');
                setPage(1);
              }}
              aria-label="Clear researcher filter"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Full Researcher Directory List */}
      <div className="bg-white rounded-2xl border border-slate-200 px-5 sm:px-6 py-4 shadow-xs">
        {filteredMatches.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Users className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">
              No matching researchers found
            </p>
            <p className="text-xs text-slate-500">
              Clear the filter text or open Researcher Tracker to look up any author directly.
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-100">
              {paginatedMatches.map((author) => (
                <div
                  key={author.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectAuthor(author.name, author.orcid || '')}
                        className="text-sm sm:text-base font-bold text-[#0F3D5E] hover:underline text-left cursor-pointer"
                      >
                        {author.name}
                      </button>
                      {author.orcid && (
                        <a
                          href={`https://orcid.org/${author.orcid}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-700 hover:underline"
                        >
                          <span>{author.orcid}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {author.affiliation}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-xs shrink-0 tabular-nums">
                    <span className="font-medium text-slate-600">
                      {author.worksCount} works · h-index: {author.hIndex}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectAuthor(author.name, author.orcid || '')}
                      className="font-bold text-[#146C94] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      View Profile →
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <Pagination
              totalItems={filteredMatches.length}
              currentPage={currentPage}
              setPage={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
};
