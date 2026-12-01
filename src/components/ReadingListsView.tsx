import React, { useEffect } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  Printer,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import { MAX_CUSTOM_LISTS } from '../data/initialData';
import { Pagination } from './Pagination';
import type {
  CustomReadingList,
  DriveDoc,
  GeneratedBrief,
  Paper,
  ReadingListItem
} from '../types/gyankosh';
import { buildBriefMarkdown, resolvePaperUrl } from '../utils/researchUtils';

interface ReadingListsViewProps {
  briefCart: ReadingListItem[];
  paginatedReadingList: ReadingListItem[];
  readingListPage: number;
  setReadingListPage: React.Dispatch<React.SetStateAction<number>>;
  customReadingLists: CustomReadingList[];
  activeReadingListsTab: 'default' | 'mylists';
  setActiveReadingListsTab: (tab: 'default' | 'mylists') => void;
  openAddToListItemId: string | null;
  setOpenAddToListItemId: React.Dispatch<React.SetStateAction<string | null>>;
  expandedCustomListId: string | null;
  setExpandedCustomListId: React.Dispatch<React.SetStateAction<string | null>>;
  expandedAbstracts: Record<string, boolean>;
  setExpandedAbstracts: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  onOpenCreateListModal: () => void;
  onToggleItemInCustomList: (listId: string, item: ReadingListItem) => void;
  onDeleteCustomList: (listId: string, listName: string) => void;
  onToggleBriefItem: (item: ReadingListItem) => void;
  onPreviewDriveDoc: (doc: DriveDoc) => void;
  onCiteItem: (item: ReadingListItem) => void;
  onSelectAuthor: (name: string) => void;
  onCitedBySearch: (paper: Paper) => void;
  isGeneratingBrief: boolean;
  generatedBrief: GeneratedBrief | null;
  onGenerateBrief: () => void;
  onBack: () => void;
}

export const ReadingListsView: React.FC<ReadingListsViewProps> = ({
  briefCart,
  paginatedReadingList,
  readingListPage,
  setReadingListPage,
  customReadingLists,
  activeReadingListsTab,
  setActiveReadingListsTab,
  openAddToListItemId,
  setOpenAddToListItemId,
  expandedCustomListId,
  setExpandedCustomListId,
  expandedAbstracts,
  setExpandedAbstracts,
  onOpenCreateListModal,
  onToggleItemInCustomList,
  onDeleteCustomList,
  onToggleBriefItem,
  onPreviewDriveDoc,
  onCiteItem,
  onSelectAuthor,
  onCitedBySearch,
  isGeneratingBrief,
  generatedBrief,
  onGenerateBrief,
  onBack
}) => {
  useEffect(() => {
    if (!openAddToListItemId) return;
    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && !target.closest('[data-add-to-list-menu]')) {
        setOpenAddToListItemId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenAddToListItemId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openAddToListItemId, setOpenAddToListItemId]);

  return (
    <div className="space-y-6">
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h1 className="text-xl font-bold text-[#0F3D5E]">Reading Lists</h1>
            <p className="text-sm text-slate-600">
              Manage your default Reading List, organize custom topic lists, and synthesize structured policy briefs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
            <span className="text-xs font-bold text-amber-900 tabular-nums">
              Default Reading List: {briefCart.length} Item(s)
            </span>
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

        {/* Tab Header Bar: Default Reading List | My Lists + Add Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveReadingListsTab('default')}
              className={`pb-2.5 text-xs sm:text-sm font-bold border-b-2 transition cursor-pointer tabular-nums ${
                activeReadingListsTab === 'default'
                  ? 'border-[#0F3D5E] text-[#0F3D5E]'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              Default Reading List ({briefCart.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveReadingListsTab('mylists')}
              className={`pb-2.5 text-xs sm:text-sm font-bold border-b-2 transition cursor-pointer tabular-nums ${
                activeReadingListsTab === 'mylists'
                  ? 'border-[#0F3D5E] text-[#0F3D5E]'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              My Lists ({customReadingLists.length}/{MAX_CUSTOM_LISTS})
            </button>
          </div>

          <button
            type="button"
            disabled={customReadingLists.length >= MAX_CUSTOM_LISTS}
            onClick={onOpenCreateListModal}
            title={
              customReadingLists.length >= MAX_CUSTOM_LISTS
                ? 'Maximum of 10 lists reached'
                : 'Create a new reading list (max 10)'
            }
            className="mb-2 px-3 py-1.5 rounded-lg bg-[#0B2545] hover:bg-[#146C94] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {customReadingLists.length >= MAX_CUSTOM_LISTS ? 'Max 10 Reached' : 'Add'}
            </span>
          </button>
        </div>

        {/* Tab Content 1: Default Reading List */}
        {activeReadingListsTab === 'default' && (
          <div className="space-y-3">
            {briefCart.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">
                  Default Reading List is currently empty
                </p>
                <p className="text-xs text-slate-500">
                  Use Knowledge Search or the SPM-NIWAS Drive Repository to save papers and SOPs.
                </p>
              </div>
            ) : (
              <div className="border-t border-slate-200/80 pt-1">
                <div className="divide-y divide-slate-200/80">
                  {paginatedReadingList.map((item) => {
                    const isInternal = item.type === 'internal';
                    const expanded = Boolean(expandedAbstracts[`rl-${item.id}`]);
                    const dropdownOpen = openAddToListItemId === item.id;
                    const assignedCount = customReadingLists.filter((l) =>
                      l.items.some((i) => i.id === item.id)
                    ).length;

                    return (
                      <article key={item.id} className="py-4 first:pt-1 last:pb-1">
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-3">
                            <h2 className="text-base sm:text-[17px] font-bold text-[#0F3D5E] leading-snug">
                              {isInternal ? (
                                <button
                                  type="button"
                                  onClick={() => onPreviewDriveDoc(item as DriveDoc)}
                                  className="text-left hover:underline cursor-pointer"
                                >
                                  {item.title}
                                </button>
                              ) : (
                                <a
                                  href={resolvePaperUrl(item as Paper)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="hover:underline"
                                >
                                  {item.title}
                                </a>
                              )}
                            </h2>

                            <div className="relative shrink-0" data-add-to-list-menu>
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenAddToListItemId(dropdownOpen ? null : item.id)
                                }
                                className="px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#0F3D5E] inline-flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
                              >
                                <Plus className="w-3.5 h-3.5 text-[#146C94]" />
                                <span>
                                  Add to My Lists
                                  {assignedCount > 0 ? ` (${assignedCount})` : ''}
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                              </button>

                              {dropdownOpen && (
                                <div className="absolute right-0 mt-1.5 w-64 rounded-xl bg-white border border-slate-200 shadow-xl z-20 p-2 space-y-1">
                                  <div className="flex items-center justify-between px-2 py-1 border-b border-slate-100">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 tabular-nums">
                                      My Lists ({customReadingLists.length}/{MAX_CUSTOM_LISTS})
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setOpenAddToListItemId(null)}
                                      className="p-0.5 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
                                      aria-label="Close list menu"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>

                                  {customReadingLists.length === 0 ? (
                                    <div className="px-2.5 py-3 text-center space-y-2">
                                      <p className="text-xs text-slate-500">
                                        No lists in My Lists yet.
                                      </p>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenAddToListItemId(null);
                                          onOpenCreateListModal();
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-[#0B2545] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                        <span>Create New List</span>
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                                      {customReadingLists.map((list) => {
                                        const inList = list.items.some(
                                          (i) => i.id === item.id
                                        );
                                        return (
                                          <button
                                            key={list.id}
                                            type="button"
                                            onClick={() =>
                                              onToggleItemInCustomList(list.id, item)
                                            }
                                            className="w-full px-2.5 py-2 text-left text-xs hover:bg-slate-50 flex items-center justify-between gap-2 rounded-lg cursor-pointer"
                                          >
                                            <span className="font-medium text-slate-800 truncate">
                                              {list.name}
                                            </span>
                                            {inList ? (
                                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 shrink-0">
                                                <Check className="w-3.5 h-3.5" />
                                                Added
                                              </span>
                                            ) : (
                                              <span className="text-[11px] font-semibold text-[#146C94] shrink-0">
                                                + Add
                                              </span>
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="text-xs sm:text-sm font-medium text-emerald-800">
                            {(item.authors || ['SPM-NIWAS Repository']).map((authorName, idx) => (
                              <React.Fragment key={`${item.id}-author-${idx}`}>
                                {idx > 0 && ', '}
                                {isInternal ? (
                                  <span>{authorName}</span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onSelectAuthor(authorName)}
                                    className="hover:underline hover:text-[#0B2545] cursor-pointer text-left"
                                  >
                                    {authorName}
                                  </button>
                                )}
                              </React.Fragment>
                            ))}
                          </div>

                          <div className="text-xs sm:text-sm text-slate-600 flex flex-wrap items-center gap-x-1.5">
                            <span className="italic text-slate-700">
                              {item.venue || 'SPM-NIWAS Repository'}
                            </span>
                            {item.year && <span className="tabular-nums">({item.year})</span>}
                          </div>

                          {item.abstract && (
                            <div className="pt-0.5">
                              <p
                                className={`text-xs sm:text-sm text-slate-600 leading-relaxed ${
                                  expanded ? '' : 'line-clamp-2'
                                }`}
                              >
                                {item.abstract}
                              </p>
                              {item.abstract.length > 160 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedAbstracts((prev) => ({
                                      ...prev,
                                      [`rl-${item.id}`]: !prev[`rl-${item.id}`]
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
                          )}

                          <div className="pt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs text-slate-500">
                            {isInternal ? (
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                                <span className="font-semibold text-amber-800">
                                  {(item as DriveDoc).category}
                                </span>
                                {(item as DriveDoc).code && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono text-slate-600">
                                      {(item as DriveDoc).code}
                                    </span>
                                  </>
                                )}
                                {(item as DriveDoc).state && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{(item as DriveDoc).state}</span>
                                  </>
                                )}
                                <span aria-hidden="true">·</span>
                                <span>Source: SPM-NIWAS Drive</span>
                                <span aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => onCiteItem(item)}
                                  className="font-semibold text-[#146C94] hover:text-[#0B2545] hover:underline cursor-pointer"
                                >
                                  Cite
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                                <button
                                  type="button"
                                  onClick={() => onCitedBySearch(item as Paper)}
                                  disabled={!(item as Paper).citations}
                                  className={`inline-flex items-center gap-1 font-semibold transition tabular-nums ${
                                    (item as Paper).citations > 0
                                      ? 'text-[#146C94] hover:text-[#0B2545] hover:underline cursor-pointer'
                                      : 'text-slate-500 cursor-default'
                                  }`}
                                >
                                  <Award className="w-3.5 h-3.5 text-amber-600" />
                                  <span>Cited by {(item as Paper).citations ?? 0}</span>
                                </button>
                                {(item as Paper).sources?.length > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>Source: {(item as Paper).sources.join(', ')}</span>
                                  </>
                                )}
                                {(item as Paper).isOa && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-semibold text-emerald-700">
                                      Open Access
                                    </span>
                                  </>
                                )}
                                {(item as Paper).isOa && (item as Paper).pdfUrl && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <a
                                      href={(item as Paper).pdfUrl || undefined}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="font-medium text-[#146C94] hover:underline inline-flex items-center gap-1"
                                    >
                                      <span>[PDF]</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  </>
                                )}
                                <span aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => onCiteItem(item)}
                                  className="font-semibold text-[#146C94] hover:text-[#0B2545] hover:underline cursor-pointer"
                                >
                                  Cite
                                </button>
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => onToggleBriefItem(item)}
                              className="ml-auto font-semibold text-rose-700 hover:underline cursor-pointer"
                            >
                              Remove from Reading List
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
                <Pagination
                  totalItems={briefCart.length}
                  currentPage={readingListPage}
                  setPage={setReadingListPage}
                />
              </div>
            )}
          </div>
        )}

        {/* Tab Content 2: My Lists */}
        {activeReadingListsTab === 'mylists' && (
          <div className="space-y-3">
            {customReadingLists.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-1.5">
                <p className="text-sm font-semibold text-slate-700">
                  No custom reading lists yet
                </p>
                <p className="text-xs text-slate-500">
                  Click <strong>Add</strong> above to create topic-specific reading lists.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 px-5 sm:px-6 py-4 bg-white">
                <div className="divide-y divide-slate-200/80">
                  {customReadingLists.map((list) => {
                    const isExpanded = expandedCustomListId === list.id;
                    return (
                      <div key={list.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                        <div className="flex items-start justify-between gap-4">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-bold text-[#0F3D5E] leading-snug">
                                {list.name}
                              </h3>
                              <span className="text-xs font-medium text-slate-500 tabular-nums">
                                · {list.items.length} Item(s)
                              </span>
                              {list.items.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedCustomListId(isExpanded ? null : list.id)
                                  }
                                  className="text-xs font-semibold text-[#146C94] hover:underline cursor-pointer"
                                >
                                  {isExpanded ? 'Hide Items' : 'View Items'}
                                </button>
                              )}
                            </div>
                            {list.description && (
                              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                {list.description}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteCustomList(list.id, list.name)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                            title={`Delete ${list.name}`}
                            aria-label={`Delete ${list.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {isExpanded && list.items.length > 0 && (
                          <ul className="pl-3 border-l border-slate-200 space-y-2 pt-1">
                            {list.items.map((savedItem) => {
                              const savedIsInternal = savedItem.type === 'internal';
                              return (
                                <li
                                  key={savedItem.id}
                                  className="flex items-start justify-between gap-3 text-xs bg-slate-50 rounded-xl p-2.5 border border-slate-200/80"
                                >
                                  <div className="min-w-0">
                                    <p className="font-bold text-[#0F3D5E] leading-snug">
                                      {savedIsInternal ? (
                                        <button
                                          type="button"
                                          onClick={() => onPreviewDriveDoc(savedItem as DriveDoc)}
                                          className="text-left hover:underline cursor-pointer"
                                        >
                                          {savedItem.title}
                                        </button>
                                      ) : (
                                        <a
                                          href={resolvePaperUrl(savedItem as Paper)}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="hover:underline"
                                        >
                                          {savedItem.title}
                                        </a>
                                      )}
                                    </p>
                                    <div className="text-slate-500 mt-0.5">
                                      {(savedItem.authors || []).map((authorName, idx) => (
                                        <React.Fragment key={`${savedItem.id}-saved-author-${idx}`}>
                                          {idx > 0 && ', '}
                                          {savedIsInternal ? (
                                            <span>{authorName}</span>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => onSelectAuthor(authorName)}
                                              className="text-emerald-800 font-medium hover:underline hover:text-[#0B2545] cursor-pointer text-left"
                                            >
                                              {authorName}
                                            </button>
                                          )}
                                        </React.Fragment>
                                      ))}
                                      {savedItem.year ? ` (${savedItem.year})` : ''}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onToggleItemInCustomList(list.id, savedItem)
                                    }
                                    className="text-rose-700 font-semibold hover:underline shrink-0 cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onGenerateBrief}
            disabled={isGeneratingBrief || briefCart.length === 0}
            className="px-5 py-2.5 rounded-xl bg-[#0F3D5E] hover:bg-[#146C94] disabled:opacity-50 text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {isGeneratingBrief ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-amber-300" />
            )}
            <span>Generate Structured Policy Brief</span>
          </button>
        </div>
      </div>

      {/* Generated Brief Output Preview */}
      {generatedBrief && (
        <article className="print-only-container bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#D97706]">
                Dr. Syama Prasad Mookerjee National Institute of Water and Sanitation
              </p>
              <h2 className="text-2xl font-serif font-bold text-[#0B2545] mt-1">
                {generatedBrief.format}
              </h2>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                Ref: <span className="font-mono">{generatedBrief.refNo}</span> · Date:{' '}
                {generatedBrief.date}
              </p>
            </div>

            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([buildBriefMarkdown(generatedBrief)], {
                    type: 'text/markdown;charset=utf-8'
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `SPM-NIWAS-Policy-Brief-${Date.now()}.md`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Markdown</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1.5 rounded-lg bg-[#0B2545] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div>
              <strong>Prepared For:</strong> {generatedBrief.audience}
            </div>
            <div>
              <strong>Policy Focus:</strong> {generatedBrief.focusQuestion}
            </div>
          </div>

          <div className="space-y-3 text-sm text-slate-700 leading-relaxed max-w-4xl">
            <h3 className="font-serif font-bold text-[#0F3D5E] text-lg">
              1. Executive Synthesis
            </h3>
            <p className="font-serif text-[15px] leading-relaxed">
              This policy brief synthesizes{' '}
              <strong>
                {generatedBrief.internalSources.length} SPM-NIWAS internal SOPs/reports
              </strong>{' '}
              and{' '}
              <strong>
                {generatedBrief.externalSources.length} peer-reviewed academic studies
              </strong>{' '}
              to support evidence-led WASH implementation across states under Jal Jeevan Mission (JJM) and Swachh Bharat Mission–Grameen (SBM-G Phase II).
            </p>

            <h3 className="font-serif font-bold text-[#0F3D5E] text-lg pt-2 tabular-nums">
              2. Consolidated Evidence Base ({generatedBrief.allSources.length} Sources)
            </h3>
            <ul className="space-y-2.5 text-xs">
              {generatedBrief.allSources.map((src, i) => (
                <li key={src.id} className="p-3.5 rounded-xl border border-slate-200">
                  <span className="font-bold text-[#0F3D5E] text-sm">
                    [{i + 1}]{' '}
                    {src.type === 'internal' ? (
                      <button
                        type="button"
                        onClick={() => onPreviewDriveDoc(src as DriveDoc)}
                        className="text-left hover:underline cursor-pointer"
                      >
                        {src.title}
                      </button>
                    ) : (
                      <a
                        href={resolvePaperUrl(src as Paper)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline"
                      >
                        {src.title}
                      </a>
                    )}
                  </span>{' '}
                  <span className="text-slate-500">
                    ({src.year || 'N.D.'} —{' '}
                    {src.type === 'internal' ? 'SPM-NIWAS Drive' : src.venue})
                  </span>
                  <p className="text-slate-600 mt-1 leading-relaxed">{src.abstract}</p>
                </li>
              ))}
            </ul>
          </div>
        </article>
      )}
    </div>
  );
};
