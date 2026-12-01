import React, { useEffect, useRef } from 'react';
import { ArrowLeft, Check, ExternalLink, Loader2, Plus, Search, Users } from 'lucide-react';
import { Pagination } from './Pagination';
import type { OrcidMatch, Paper, ResearcherProfile } from '../types/gyankosh';
import { resolvePaperUrl } from '../utils/researchUtils';

interface FacultyTrackerViewProps {
  researcherQuery: string;
  setResearcherQuery: (q: string) => void;
  orcidInput: string;
  setOrcidInput: (id: string) => void;
  researcherLoading: boolean;
  researcherError: string | null;
  researcherProfile: ResearcherProfile | null;
  researcherWorks: Paper[];
  paginatedResearcherWorks: Paper[];
  facultyWorksPage: number;
  setFacultyWorksPage: React.Dispatch<React.SetStateAction<number>>;
  suggestedAuthors?: OrcidMatch[];
  onLookup: (name: string, orcid: string) => void;
  onSelectAuthor: (name: string, orcid?: string) => void;
  onBack: () => void;
  isInBriefCart: (id: string) => boolean;
  toggleBriefItem: (paper: Paper) => void;
}

export const FacultyTrackerView: React.FC<FacultyTrackerViewProps> = ({
  researcherQuery,
  setResearcherQuery,
  orcidInput,
  setOrcidInput,
  researcherLoading,
  researcherError,
  researcherProfile,
  researcherWorks,
  paginatedResearcherWorks,
  facultyWorksPage,
  setFacultyWorksPage,
  suggestedAuthors = [],
  onLookup,
  onSelectAuthor,
  onBack,
  isInBriefCart,
  toggleBriefItem
}) => {
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!researcherProfile && !researcherLoading && !researcherQuery) {
      nameInputRef.current?.focus();
    }
  }, [researcherProfile, researcherLoading, researcherQuery]);

  return (
    <div className="space-y-6">
      {/* Lookup Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Researcher &amp; Author Profile
            </p>
            <h1 className="text-xl font-bold text-[#0F3D5E] mt-0.5">
              {researcherProfile?.name || researcherQuery || 'Researcher & Author Lookup'}
            </h1>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onLookup(researcherQuery, orcidInput);
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-3"
        >
          <div className="md:col-span-5">
            <label
              htmlFor="researcher-name-input"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              Researcher / Author Name
            </label>
            <input
              ref={nameInputRef}
              id="researcher-name-input"
              type="text"
              value={researcherQuery}
              onChange={(e) => setResearcherQuery(e.target.value)}
              placeholder="e.g., Ashok Gadgil or Ligy Philip"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#146C94]"
            />
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="researcher-orcid-input"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              16-Digit ORCID iD (Optional)
            </label>
            <input
              id="researcher-orcid-input"
              type="text"
              value={orcidInput}
              onChange={(e) => setOrcidInput(e.target.value)}
              placeholder="0000-0002-7523-3250"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#146C94]"
            />
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={researcherLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0F3D5E] hover:bg-[#146C94] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition whitespace-nowrap"
            >
              {researcherLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>Lookup Profile</span>
            </button>
          </div>
        </form>
      </div>

      {/* Researcher Output */}
      {researcherLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-[#146C94] animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-700">
            Fetching verified ORCID record &amp; OpenAlex citation bibliometrics...
          </p>
        </div>
      ) : researcherError ? (
        <div className="bg-white rounded-2xl border border-rose-200 p-6 text-center text-sm text-rose-700">
          {researcherError}
        </div>
      ) : !researcherProfile ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 text-center space-y-4">
          <div className="w-11 h-11 rounded-2xl bg-slate-100 text-[#0F3D5E] flex items-center justify-center mx-auto">
            <Users className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-lg mx-auto">
            <h2 className="text-base font-bold text-[#0F3D5E]">
              Look Up Any Researcher or Author
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Enter a researcher&apos;s name or 16-digit ORCID iD above to retrieve their verified publications, citation totals, and h-index.
            </p>
          </div>
          {suggestedAuthors.length > 0 && (
            <div className="pt-2 space-y-2 max-w-2xl mx-auto">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Quick-Pick from Current Search Matches
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {suggestedAuthors.map((author) => (
                  <button
                    key={author.id}
                    type="button"
                    onClick={() => onSelectAuthor(author.name, author.orcid || '')}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#0F3D5E] cursor-pointer transition"
                  >
                    {author.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        researcherProfile && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-xl font-bold text-slate-900">
                    {researcherProfile.name}
                  </h2>
                  {researcherProfile.orcid && (
                    <a
                      href={`https://orcid.org/${researcherProfile.orcid}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-emerald-800 hover:underline"
                    >
                      <span>ORCID: {researcherProfile.orcid}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <p className="text-sm font-medium text-[#146C94]">
                  {researcherProfile.affiliation}
                </p>
                {researcherProfile.bio && (
                  <p className="text-xs text-slate-600 max-w-3xl pt-1 leading-relaxed">
                    {researcherProfile.bio}
                  </p>
                )}
              </div>

              {/* Metrics Strip */}
              <div className="grid grid-cols-3 gap-3 shrink-0 tabular-nums">
                <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
                  <div className="text-lg font-bold text-[#0F3D5E]">
                    {researcherProfile.worksCount}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">Works</div>
                </div>
                <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
                  <div className="text-lg font-bold text-[#0F3D5E]">
                    {researcherProfile.citedByCount}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">Citations</div>
                </div>
                <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
                  <div className="text-lg font-bold text-[#D97706]">
                    {researcherProfile.hIndex}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">h-index</div>
                </div>
              </div>
            </div>

            {/* Publications List */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-[#0F3D5E] tabular-nums">
                Papers Written by {researcherProfile.name} ({researcherWorks.length})
              </h3>
              {researcherWorks.length === 0 ? (
                <div className="py-6 border-t border-slate-100 text-xs text-slate-600">
                  No indexed publications were returned for {researcherProfile.name}.
                </div>
              ) : (
                <div className="divide-y divide-slate-200/80">
                  {paginatedResearcherWorks.map((work) => {
                    const selected = isInBriefCart(work.id);
                    const workHref = resolvePaperUrl(work);
                    return (
                      <article
                        key={work.id}
                        className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                            <span className="font-bold text-slate-700">
                              {work.year || 'N.D.'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="italic text-[#146C94] truncate">{work.venue}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-slate-600">
                              {work.citations} Citations
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-[#0F3D5E] leading-snug">
                            <a
                              href={workHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:underline"
                            >
                              {work.title}
                            </a>
                          </h4>
                          {work.authors?.length > 0 && (
                            <div className="text-xs text-emerald-800 font-medium">
                              {work.authors.map((authorName, idx) => (
                                <React.Fragment key={`${work.id}-author-${idx}`}>
                                  {idx > 0 && ', '}
                                  <button
                                    type="button"
                                    onClick={() => onSelectAuthor(authorName)}
                                    className="hover:underline hover:text-[#0B2545] cursor-pointer text-left"
                                    title={`View researcher profile for ${authorName}`}
                                  >
                                    {authorName}
                                  </button>
                                </React.Fragment>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={workHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>{work.doi ? 'DOI' : 'Open'}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => toggleBriefItem(work)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                              selected
                                ? 'bg-emerald-600 text-white'
                                : 'bg-[#0F3D5E] text-white hover:bg-[#146C94]'
                            }`}
                          >
                            {selected ? (
                              <>
                                <Check className="w-3.5 h-3.5" /> Saved
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" /> Save to Reading List
                              </>
                            )}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
              <Pagination
                totalItems={researcherWorks.length}
                currentPage={facultyWorksPage}
                setPage={setFacultyWorksPage}
              />
            </div>
          </div>
        )
      )}
    </div>
  );
};
