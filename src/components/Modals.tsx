import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileCheck2,
  Info,
  Plus,
  X
} from 'lucide-react';
import { INDIAN_STATES_AND_UTS, MAX_CUSTOM_LISTS } from '../data/initialData';
import type {
  CitationStyle,
  DriveDoc,
  ReadingListItem,
  RegistrationDetails
} from '../types/gyankosh';
import {
  capitalizeNameWords,
  countWords,
  formatCitation,
  formatIndianMobile,
  isValidGoogleEmail,
  isValidIndianMobile,
  limitToMaxWords
} from '../utils/researchUtils';

const CITATION_STYLES: CitationStyle[] = [
  'APA',
  'MLA',
  'Chicago',
  'Harvard',
  'IEEE',
  'BibTeX'
];

/* ============================================================================
   1. CITATION FORMATTER MODAL
============================================================================ */
interface CitationModalProps {
  item: ReadingListItem | null;
  style: CitationStyle;
  setStyle: (s: CitationStyle) => void;
  onClose: () => void;
  onCopied: () => void;
}

export const CitationModal: React.FC<CitationModalProps> = ({
  item,
  style,
  setStyle,
  onClose,
  onCopied
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [item, style]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const formattedText = formatCitation(item, style);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedText);
      setCopied(true);
      onCopied();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onCopied();
    }
  };

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cite-modal-title"
      className="no-print fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 id="cite-modal-title" className="text-lg font-bold text-[#0F3D5E]">
              Cite Reference
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{item.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            aria-label="Close citation dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Style Selector Tabs */}
        <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-xl">
          {CITATION_STYLES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStyle(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                style === s
                  ? 'bg-white text-[#0B2545] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 whitespace-pre-wrap break-words font-mono leading-relaxed select-all">
          {formattedText}
        </pre>

        <div className="pt-1 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="px-4 py-2 rounded-xl bg-[#0F3D5E] hover:bg-[#146C94] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : `Copy ${style}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. DRIVE BENCHMARK & DOCUMENT PREVIEW MODAL
============================================================================ */
interface DrivePreviewModalProps {
  doc: DriveDoc | null;
  onClose: () => void;
  isInBriefCart: boolean;
  onToggleSave: (doc: DriveDoc) => void;
}

export const DrivePreviewModal: React.FC<DrivePreviewModalProps> = ({
  doc,
  onClose,
  isInBriefCart,
  onToggleSave
}) => {
  useEffect(() => {
    if (!doc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [doc, onClose]);

  if (!doc) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-preview-title"
      className="no-print fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
              <span className="font-semibold text-amber-800">{doc.category}</span>
              <span aria-hidden="true">·</span>
              <span>{doc.state}</span>
              <span aria-hidden="true">·</span>
              <span>{doc.year}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{doc.code}</span>
            </div>
            <h3 id="drive-preview-title" className="text-lg font-bold text-[#0F3D5E]">
              {doc.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer shrink-0"
            aria-label="Close document preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div>
            <span className="text-slate-500">Folder Path:</span>{' '}
            <span className="font-mono text-slate-800 break-all">{doc.driveFolder}</span>
          </div>
          <div>
            <span className="text-slate-500">File &amp; Sync:</span>{' '}
            <span className="font-medium text-slate-800">
              {doc.fileSize} · {doc.lastSynced}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Executive Summary
          </h4>
          <p className="text-sm text-slate-700 leading-relaxed">{doc.abstract}</p>
        </div>

        {doc.keyParameters && doc.keyParameters.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <FileCheck2 className="w-3.5 h-3.5 text-[#0D9488]" />
              <span>Key Technical Parameters &amp; Benchmarks</span>
            </h4>
            <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-200 list-disc pl-8">
              {doc.keyParameters.map((param, idx) => (
                <li key={idx}>{param}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          {doc.driveUrl ? (
            <a
              href={doc.driveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#146C94]" />
              <span>Open Drive Folder</span>
            </a>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => onToggleSave(doc)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                isInBriefCart
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#0F3D5E] hover:bg-[#146C94] text-white'
              }`}
            >
              {isInBriefCart ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved to Reading List</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save to Reading List</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   3. CREATE CUSTOM READING LIST MODAL
============================================================================ */
interface CreateListModalProps {
  open: boolean;
  customCount: number;
  newListName: string;
  setNewListName: (name: string) => void;
  newListDescription: string;
  setNewListDescription: (desc: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const CreateListModal: React.FC<CreateListModalProps> = ({
  open,
  customCount,
  newListName,
  setNewListName,
  newListDescription,
  setNewListDescription,
  onClose,
  onSubmit
}) => {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-list-title"
      className="no-print fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 id="create-list-title" className="text-lg font-bold text-[#0F3D5E]">
              Create Reading List
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {customCount}/{MAX_CUSTOM_LISTS} custom lists created
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            aria-label="Close create reading list modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="new-list-name"
                className="block text-xs font-semibold text-slate-700"
              >
                List Name <span className="text-rose-600">*</span>
              </label>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {countWords(newListName)}/8 words
              </span>
            </div>
            <input
              id="new-list-name"
              type="text"
              required
              value={newListName}
              onChange={(e) => setNewListName(limitToMaxWords(e.target.value, 8))}
              placeholder="e.g., FSTP Desludging & Co-Composting"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#146C94]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="new-list-desc"
                className="block text-xs font-semibold text-slate-700"
              >
                Description (Optional)
              </label>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {countWords(newListDescription)}/30 words
              </span>
            </div>
            <textarea
              id="new-list-desc"
              rows={3}
              value={newListDescription}
              onChange={(e) => setNewListDescription(limitToMaxWords(e.target.value, 30))}
              placeholder="Optional note on how this reading list will be used..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#146C94]"
            />
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#0F3D5E] hover:bg-[#146C94] text-white text-xs font-semibold cursor-pointer"
          >
            Create List
          </button>
        </div>
      </form>
    </div>
  );
};

/* ============================================================================
   4. ADD DRIVE DOCUMENT MODAL
============================================================================ */
interface AddDriveDocModalProps {
  open: boolean;
  newDriveTitle: string;
  setNewDriveTitle: (v: string) => void;
  newDriveCategory: string;
  setNewDriveCategory: (v: string) => void;
  newDriveState: string;
  setNewDriveState: (v: string) => void;
  newDriveAbstract: string;
  setNewDriveAbstract: (v: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const AddDriveDocModal: React.FC<AddDriveDocModalProps> = ({
  open,
  newDriveTitle,
  setNewDriveTitle,
  newDriveCategory,
  setNewDriveCategory,
  newDriveState,
  setNewDriveState,
  newDriveAbstract,
  setNewDriveAbstract,
  onClose,
  onSubmit
}) => {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-drive-title"
      className="no-print fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 id="add-drive-title" className="text-lg font-bold text-[#0F3D5E]">
            Index New Drive Document
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            aria-label="Close add Drive document modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label
              htmlFor="drive-doc-title"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Document Title *
            </label>
            <input
              id="drive-doc-title"
              type="text"
              required
              value={newDriveTitle}
              onChange={(e) => setNewDriveTitle(e.target.value)}
              placeholder="e.g., SOP for Community Greywater Reuse in Coastal Blocks"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="drive-doc-category"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Category
              </label>
              <select
                id="drive-doc-category"
                value={newDriveCategory}
                onChange={(e) => setNewDriveCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium bg-white"
              >
                <option value="SOPs & Guidelines">SOPs &amp; Guidelines</option>
                <option value="Training Modules">Training Modules</option>
                <option value="State Case Studies">State Case Studies</option>
                <option value="Policy Advisories">Policy Advisories</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="drive-doc-state"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                State / Scope
              </label>
              <select
                id="drive-doc-state"
                value={newDriveState}
                onChange={(e) => setNewDriveState(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium bg-white"
              >
                <option value="National">National</option>
                <option value="Odisha">Odisha</option>
                <option value="West Bengal">West Bengal</option>
                <option value="Rajasthan">Rajasthan</option>
                <option value="Tamil Nadu">Tamil Nadu</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="drive-doc-abstract"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Abstract / Executive Summary
            </label>
            <textarea
              id="drive-doc-abstract"
              rows={3}
              value={newDriveAbstract}
              onChange={(e) => setNewDriveAbstract(e.target.value)}
              placeholder="Brief summary of technical guidelines and applicability..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#0F3D5E] text-white text-xs font-semibold cursor-pointer"
          >
            Save to Repository
          </button>
        </div>
      </form>
    </div>
  );
};

/* ============================================================================
   5. LOGGED-OUT LOGIN MODAL
============================================================================ */
interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onGoogleLogin: () => void;
  onOpenRegister: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  open,
  onClose,
  onGoogleLogin,
  onOpenRegister
}) => {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      className="no-print fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B2545] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3
                id="login-modal-title"
                className="text-base font-bold tracking-tight text-[#0B2545] leading-tight"
              >
                SPM NIWAS <span className="text-amber-500 font-normal">|</span> Gyankosh
              </h3>
              <p className="text-[11px] font-medium text-teal-700 leading-tight mt-0.5">
                Repository and research assistant
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            aria-label="Close login dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
          Unified repository for WASH SOPs, technical guidelines, and peer-reviewed research, built for SPM-NIWAS researchers, authors, and state water &amp; sanitation officials.
        </p>

        <div className="space-y-2.5 pt-1 flex flex-col items-end">
          <button
            type="button"
            onClick={onGoogleLogin}
            className="w-full py-2.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 border border-slate-300/80 font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <span className="w-4 h-4 rounded-full bg-white flex items-center justify-center shrink-0">
              <svg className="w-3 h-3" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.275c0-.85-.075-1.675-.215-2.475H12v4.69h6.445c-.28 1.49-1.125 2.755-2.395 3.605v2.995h3.875c2.265-2.085 3.565-5.16 3.565-8.815z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.955-1.075 7.94-2.91l-3.875-2.995c-1.075.72-2.45 1.15-4.065 1.15-3.125 0-5.77-2.11-6.715-4.945H1.28v3.09C3.255 21.31 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.285 14.3c-.24-.72-.38-1.49-.38-2.3s.14-1.58.38-2.3V6.61H1.28C.465 8.235 0 10.065 0 12s.465 3.765 1.28 5.39l4.005-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.755c1.76 0 3.34.605 4.585 1.795l3.435-3.435C17.95 1.185 15.235 0 12 0 7.31 0 3.255 2.69 1.28 6.61l4.005 3.09c.945-2.835 3.59-4.945 6.715-4.945z"
                />
              </svg>
            </span>
            <span>Log in with Google</span>
          </button>

          <button
            type="button"
            onClick={onOpenRegister}
            className="text-xs font-semibold text-[#146C94] hover:text-[#0B2545] hover:underline cursor-pointer"
          >
            Register
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   6. REGISTER MODAL & REGISTRATION CONFIRMATION MODAL
============================================================================ */
interface RegisterModalProps {
  open: boolean;
  regGovtType: string;
  setRegGovtType: (v: string) => void;
  regStateUt: string;
  setRegStateUt: (v: string) => void;
  regName: string;
  setRegName: (v: string) => void;
  regDesignation: string;
  setRegDesignation: (v: string) => void;
  regOrganisation: string;
  setRegOrganisation: (v: string) => void;
  regMobile: string;
  setRegMobile: (v: string) => void;
  regEmail: string;
  setRegEmail: (v: string) => void;
  regError: string;
  setRegError: (v: string) => void;
  onClose: () => void;
  onBackToLogin: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const RegisterModal: React.FC<RegisterModalProps> = ({
  open,
  regGovtType,
  setRegGovtType,
  regStateUt,
  setRegStateUt,
  regName,
  setRegName,
  regDesignation,
  setRegDesignation,
  regOrganisation,
  setRegOrganisation,
  regMobile,
  setRegMobile,
  regEmail,
  setRegEmail,
  regError,
  setRegError,
  onClose,
  onBackToLogin,
  onSubmit
}) => {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-modal-title"
      className="no-print fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B2545] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3
                id="register-modal-title"
                className="text-base font-bold tracking-tight text-[#0B2545] leading-tight"
              >
                SPM NIWAS <span className="text-amber-500 font-normal">|</span> Gyankosh
              </h3>
              <p className="text-[11px] font-medium text-teal-700 leading-tight mt-0.5">
                Official registration request
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            aria-label="Close Register dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-slate-700">
            Affiliation <span className="text-rose-600">*</span>
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            {['Central Govt', 'State and UT'].map((option) => {
              const selected = regGovtType === option;
              return (
                <label
                  key={option}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition ${
                    selected
                      ? 'border-[#0B2545] bg-[#0B2545]/5 text-[#0B2545]'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="regGovtType"
                    value={option}
                    checked={selected}
                    onChange={() => {
                      setRegGovtType(option);
                      if (option === 'Central Govt') setRegStateUt('');
                      setRegError('');
                    }}
                    className="accent-[#0B2545] cursor-pointer"
                  />
                  <span>{option}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="reg-state-ut"
            className="block text-xs font-semibold text-slate-700"
          >
            State and UT{' '}
            {regGovtType === 'State and UT' && <span className="text-rose-600">*</span>}
          </label>
          <select
            id="reg-state-ut"
            value={regStateUt}
            disabled={regGovtType === 'Central Govt'}
            onChange={(e) => {
              setRegStateUt(e.target.value);
              setRegError('');
            }}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 bg-white disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#146C94]"
          >
            <option value="">
              {regGovtType === 'Central Govt'
                ? 'Not applicable (Central Govt)'
                : 'Select State or Union Territory'}
            </option>
            {INDIAN_STATES_AND_UTS.map((stateName) => (
              <option key={stateName} value={stateName}>
                {stateName}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700">
            Name <span className="text-rose-600">*</span>
          </label>
          <input
            id="reg-name"
            type="text"
            required
            value={regName}
            onChange={(e) => {
              setRegName(capitalizeNameWords(e.target.value));
              setRegError('');
            }}
            placeholder="Enter full name"
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#146C94]"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="reg-designation"
            className="block text-xs font-semibold text-slate-700"
          >
            Designation <span className="text-rose-600">*</span>
          </label>
          <input
            id="reg-designation"
            type="text"
            required
            value={regDesignation}
            onChange={(e) => {
              setRegDesignation(capitalizeNameWords(e.target.value));
              setRegError('');
            }}
            placeholder="Enter designation"
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#146C94]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="reg-org" className="block text-xs font-semibold text-slate-700">
            Organisation / Dept <span className="text-rose-600">*</span>
          </label>
          <input
            id="reg-org"
            type="text"
            required
            value={regOrganisation}
            onChange={(e) => {
              setRegOrganisation(capitalizeNameWords(e.target.value));
              setRegError('');
            }}
            placeholder="Enter organisation or department"
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#146C94]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label htmlFor="reg-mobile" className="block text-xs font-semibold text-slate-700">
                Mobile <span className="text-rose-600">*</span>
              </label>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {regMobile.replace(/\s+/g, '').length}/10
              </span>
            </div>
            <input
              id="reg-mobile"
              type="tel"
              inputMode="numeric"
              required
              value={regMobile}
              onChange={(e) => {
                setRegMobile(formatIndianMobile(e.target.value));
                setRegError('');
              }}
              placeholder="98765 43210"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#146C94]"
            />
            {regMobile && !isValidIndianMobile(regMobile) && (
              <p className="text-[10px] text-amber-700 leading-tight">
                10 digits starting with 6, 7, 8, or 9.
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700">
              Email (Google) <span className="text-rose-600">*</span>
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={regEmail}
              onChange={(e) => {
                setRegEmail(e.target.value);
                setRegError('');
              }}
              placeholder="name@gmail.com"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#146C94]"
            />
            {regEmail && !isValidGoogleEmail(regEmail) ? (
              <p className="text-[10px] text-amber-700 leading-tight">
                Use Gmail or Google Workspace.
              </p>
            ) : (
              <p className="text-[10px] text-slate-500 leading-tight">
                Gmail, Googlemail, or Google Workspace.
              </p>
            )}
          </div>
        </div>

        {regError && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
            {regError}
          </div>
        )}

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToLogin}
            className="text-xs font-semibold text-[#146C94] hover:underline cursor-pointer"
          >
            ← Back to Login
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-[#0B2545] hover:bg-[#146C94] text-white text-xs font-semibold cursor-pointer transition"
          >
            Register
          </button>
        </div>
      </form>
    </div>
  );
};

interface RegisterSuccessModalProps {
  open: boolean;
  details: RegistrationDetails | null;
  onClose: () => void;
}

export const RegisterSuccessModal: React.FC<RegisterSuccessModalProps> = ({
  open,
  details,
  onClose
}) => {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reg-success-title"
      className="no-print fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B2545] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight text-[#0B2545] leading-tight">
                SPM NIWAS <span className="text-amber-500 font-normal">|</span> Gyankosh
              </h3>
              <p className="text-[11px] font-medium text-teal-700 leading-tight mt-0.5">
                Repository and research assistant
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-start gap-3 pt-1">
          <div className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h4 id="reg-success-title" className="text-sm sm:text-base font-bold text-slate-900">
              Registration Details Captured
            </h4>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Your details have been captured, and the <strong>SPM-NIWAS team</strong> will get in touch with you regarding your registration details through phone and email.
            </p>
          </div>
        </div>

        {details && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
            <div>
              <span className="font-semibold text-slate-700">Name:</span> {details.name}
            </div>
            <div>
              <span className="font-semibold text-slate-700">Affiliation:</span>{' '}
              {details.govtType}
              {details.stateUt ? ` (${details.stateUt})` : ''}
            </div>
            <div>
              <span className="font-semibold text-slate-700">Designation &amp; Dept:</span>{' '}
              {details.designation}, {details.organisation}
            </div>
            <div>
              <span className="font-semibold text-slate-700">Phone:</span>{' '}
              <span className="font-mono">{details.mobile}</span>
            </div>
            <div>
              <span className="font-semibold text-slate-700">Email:</span> {details.email}
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#0B2545] hover:bg-[#146C94] text-white text-xs font-semibold cursor-pointer transition"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   7. BETA RELEASE INFO & DISCLAIMER MODAL
============================================================================ */
interface BetaInfoModalProps {
  open: boolean;
  onClose: () => void;
}

export const BetaInfoModal: React.FC<BetaInfoModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="beta-info-modal-title"
      className="no-print fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0B2545] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3
                  id="beta-info-modal-title"
                  className="text-base font-bold tracking-tight text-[#0B2545] leading-tight"
                >
                  SPM NIWAS <span className="text-amber-500 font-normal">|</span> Gyankosh
                </h3>
                <span className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold uppercase tracking-wider leading-none">
                  Beta
                </span>
              </div>
              <p className="text-[11px] font-medium text-teal-700 leading-tight mt-0.5">
                Knowledge Search &amp; Research Portal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
            aria-label="Close Beta information dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80">
          <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="space-y-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
            <p className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#0F3D5E] shrink-0" />
              <span>Beta Release Notice</span>
            </p>
            <p>
              <strong>SPM NIWAS | Gyankosh</strong> is currently in <strong>Beta</strong>, and the software is actively being developed and improved.
            </p>
            <p>
              <strong>SPM-NIWAS is not responsible for the accuracy, completeness, or reliability</strong> of external search results or metadata surfaced through this portal. Please use this tool with caution and conduct your own independent due diligence in research.
            </p>
          </div>
        </div>

        <div className="pt-1 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#0B2545] hover:bg-[#146C94] text-white text-xs font-semibold cursor-pointer transition"
          >
            Understood
          </button>
        </div>
      </div>
    </div>
  );
};
