import React from 'react';
import { ArrowLeft, Check, FileCheck2, HardDrive, Plus, Search } from 'lucide-react';
import { Pagination } from './Pagination';
import type { DriveDoc } from '../types/gyankosh';

interface DriveRepositoryViewProps {
  driveSearch: string;
  setDriveSearch: (q: string) => void;
  driveCategory: string;
  setDriveCategory: (cat: string) => void;
  driveStateFilter: string;
  setDriveStateFilter: (state: string) => void;
  filteredDriveDocs: DriveDoc[];
  paginatedDriveRepoDocs: DriveDoc[];
  driveRepoPage: number;
  setDriveRepoPage: React.Dispatch<React.SetStateAction<number>>;
  canManageDriveDocs: boolean;
  onOpenAddModal: () => void;
  onPreviewDoc: (doc: DriveDoc) => void;
  isInBriefCart: (id: string) => boolean;
  toggleBriefItem: (doc: DriveDoc) => void;
  onBack: () => void;
}

export const DriveRepositoryView: React.FC<DriveRepositoryViewProps> = ({
  driveSearch,
  setDriveSearch,
  driveCategory,
  setDriveCategory,
  driveStateFilter,
  setDriveStateFilter,
  filteredDriveDocs,
  paginatedDriveRepoDocs,
  driveRepoPage,
  setDriveRepoPage,
  canManageDriveDocs,
  onOpenAddModal,
  onPreviewDoc,
  isInBriefCart,
  toggleBriefItem,
  onBack
}) => {
  return (
    <div className="space-y-6">
      {/* Institutional Repository Header */}
      <div className="bg-gradient-to-r from-[#0F3D5E] to-[#146C94] text-white rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-amber-300 text-xs font-semibold">
              <HardDrive className="w-3.5 h-3.5" />
              <span>SPM-NIWAS_Knowledge_Repository</span>
            </div>
            <h1 className="text-xl font-bold">
              SPM-NIWAS Internal SOPs, Training Manuals &amp; State Compendiums
            </h1>
            <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
              Browse technical Standard Operating Procedures, capacity-building handbooks, state WASH case studies, and water quality advisories for Jal Jeevan Mission and Swachh Bharat Mission–Grameen.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-center">
            {canManageDriveDocs ? (
              <button
                type="button"
                onClick={onOpenAddModal}
                className="px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-2 shadow-xs cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Link / Add Drive PDF</span>
              </button>
            ) : (
              <span className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-medium text-sky-100">
                Read-Only State Official View
              </span>
            )}
            <button
              type="button"
              onClick={onBack}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={driveSearch}
            onChange={(e) => setDriveSearch(e.target.value)}
            aria-label="Filter Drive repository documents"
            placeholder="Filter internal SOPs, manuals, or document codes..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#146C94]"
          />
        </div>

        <select
          value={driveCategory}
          onChange={(e) => setDriveCategory(e.target.value)}
          aria-label="Filter by Folder Category"
          className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white cursor-pointer"
        >
          <option value="ALL">All Folder Categories</option>
          <option value="SOPs & Guidelines">SOPs &amp; Guidelines</option>
          <option value="Training Modules">Training Modules</option>
          <option value="State Case Studies">State Case Studies</option>
          <option value="Policy Advisories">Policy Advisories</option>
        </select>

        <select
          value={driveStateFilter}
          onChange={(e) => setDriveStateFilter(e.target.value)}
          aria-label="Filter by State or Scope"
          className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white cursor-pointer"
        >
          <option value="ALL">All States / National</option>
          <option value="National">National</option>
          <option value="Odisha">Odisha</option>
          <option value="West Bengal">West Bengal</option>
          <option value="Rajasthan">Rajasthan</option>
          <option value="Tamil Nadu">Tamil Nadu</option>
        </select>
      </div>

      {/* Drive Documents Grid */}
      {filteredDriveDocs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <HardDrive className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-base font-semibold text-slate-800">
            No internal documents match your filter
          </p>
          <p className="text-xs text-slate-500">
            Clear the search query or select a different category or state scope.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {paginatedDriveRepoDocs.map((doc) => {
            const selected = isInBriefCart(doc.id);
            return (
              <article
                key={doc.id}
                className={`bg-white rounded-2xl border p-5 flex flex-col justify-between gap-4 transition ${
                  selected
                    ? 'border-[#146C94] ring-1 ring-[#146C94]/30'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="space-y-2">
                  {/* Unboxed Typographic Metadata Kicker */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 tabular-nums">
                    <span className="font-semibold text-amber-800">{doc.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doc.state}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doc.year}</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">{doc.code}</div>
                  <h2 className="text-base font-bold text-[#0F3D5E] leading-snug">
                    <button
                      type="button"
                      onClick={() => onPreviewDoc(doc)}
                      className="text-left hover:underline cursor-pointer"
                    >
                      {doc.title}
                    </button>
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                    {doc.abstract}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onPreviewDoc(doc)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileCheck2 className="w-3.5 h-3.5 text-[#146C94]" />
                    <span>Inspect Benchmarks</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleBriefItem(doc)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      selected
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#0F3D5E] text-white hover:bg-[#146C94]'
                    }`}
                  >
                    {selected ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Saved</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Save to Reading List</span>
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
        totalItems={filteredDriveDocs.length}
        currentPage={driveRepoPage}
        setPage={setDriveRepoPage}
      />
    </div>
  );
};
