import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { DriveRepositoryView } from './components/DriveRepositoryView';
import { FacultyTrackerView } from './components/FacultyTrackerView';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import {
  AddDriveDocModal,
  BetaInfoModal,
  CitationModal,
  CreateListModal,
  DrivePreviewModal,
  LoginModal,
  RegisterModal,
  RegisterSuccessModal
} from './components/Modals';
import { ReadingListsView } from './components/ReadingListsView';
import { ResearcherMatchesView } from './components/ResearcherMatchesView';
import { ResultsView } from './components/ResultsView';
import {
  INITIAL_DRIVE_DOCS,
  ITEMS_PER_PAGE,
  MAX_CUSTOM_LISTS,
  REPOSITORY_OPTIONS,
  ROTATING_SEARCH_HINTS
} from './data/initialData';
import { auth, googleProvider, testConnection } from './firebase';
import {
  addItemToCustomListInFirestore,
  addReadingListItem,
  createCustomListInFirestore,
  createDriveDocInFirestore,
  createRegistrationRequestInFirestore,
  deleteCustomListInFirestore,
  deleteSearchHistoryInFirestore,
  ensureUserProfile,
  removeItemFromCustomListInFirestore,
  removeReadingListItem,
  subscribeCustomReadingLists,
  subscribePublicDriveDocs,
  subscribeReadingListItems,
  subscribeSearchHistory,
  upsertSearchHistoryInFirestore
} from './services/firestoreService';
import {
  federatedSearch,
  fetchCitingWorks,
  fetchResearcherProfile,
  loadMorePapers,
  type SearchPaginationSession
} from './services/researchApi';
import type {
  ActiveTab,
  AuthUser,
  CitationStyle,
  CustomReadingList,
  DriveDoc,
  GeneratedBrief,
  OrcidMatch,
  Paper,
  ReadingListItem,
  RegistrationDetails,
  RepoKey,
  RepoSearchStatus,
  ResearcherProfile,
  ResultsSubTab,
  SearchHistoryItem,
  SearchQueryOptions,
  SelectedRepos,
  SortOption,
  ToastMessage
} from './types/gyankosh';
import {
  popNavEntry,
  pushNavEntry,
  type NavHistoryEntry
} from './utils/navHistory';
import { countNewPapersSince } from './utils/queryParser';
import {
  buildStructuredBrief,
  capitalizeFirstLetter,
  capitalizeNameWords,
  capitalizeSentences,
  filterAndSortPapers,
  isValidGoogleEmail,
  isValidIndianMobile
} from './utils/researchUtils';

const STORAGE_KEYS = {
  SEARCH_HISTORY: 'gyankosh_search_history_v1'
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const LOGGED_OUT_USER: AuthUser = {
  loggedIn: false,
  name: '',
  email: '',
  avatarUrl: '',
  role: 'Logged Out User'
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab]);

  // Toast State
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (message: string, type: ToastMessage['type'] = 'info') => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, type });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Firebase Auth & Firestore Session State
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser>(LOGGED_OUT_USER);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user) {
        setFirebaseUid(null);
        setAuthUser(LOGGED_OUT_USER);
        setBriefCart([]);
        setCustomReadingLists([]);
        setSearchHistory(loadFromStorage<SearchHistoryItem[]>(STORAGE_KEYS.SEARCH_HISTORY, []));
        setAuthReady(true);
        return;
      }

      const email = user.email || '';
      const fallbackRole =
        user.emailVerified && email.toLowerCase() === 'director@spmniwas.in'
          ? 'Admin'
          : 'Logged In User';

      setFirebaseUid(user.uid);
      setAuthUser({
        loggedIn: true,
        name: user.displayName || email.split('@')[0] || 'Researcher',
        email,
        avatarUrl: user.photoURL || '',
        role: fallbackRole
      });
      setAuthReady(true);

      void ensureUserProfile(user)
        .then((profile) => {
          setAuthUser(profile);
        })
        .catch((err) => {
          console.error('Background profile sync warning:', err);
        });
    });
    return () => unsub();
  }, []);

  // Modals & Registration State
  const [showBetaInfoModal, setShowBetaInfoModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showRegisterSuccessModal, setShowRegisterSuccessModal] = useState(false);
  const [submittedRegDetails, setSubmittedRegDetails] =
    useState<RegistrationDetails | null>(null);
  const [regGovtType, setRegGovtType] = useState('Central Govt');
  const [regStateUt, setRegStateUt] = useState('');
  const [regName, setRegName] = useState('');
  const [regDesignation, setRegDesignation] = useState('');
  const [regOrganisation, setRegOrganisation] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regError, setRegError] = useState('');

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');

    if (regGovtType === 'State and UT' && !regStateUt) {
      setRegError('Please select a State or Union Territory.');
      return;
    }

    const cleanName = capitalizeNameWords(regName.trim());
    if (!cleanName) {
      setRegError('Please enter your full name.');
      return;
    }

    const cleanDesignation = capitalizeNameWords(regDesignation.trim());
    if (!cleanDesignation) {
      setRegError('Please enter your designation.');
      return;
    }

    const cleanOrganisation = capitalizeNameWords(regOrganisation.trim());
    if (!cleanOrganisation) {
      setRegError('Please enter your organisation or department.');
      return;
    }

    if (!isValidIndianMobile(regMobile)) {
      setRegError('Mobile number must be 10 digits starting with 6, 7, 8, or 9.');
      return;
    }

    const cleanEmail = regEmail.trim().toLowerCase();
    if (!isValidGoogleEmail(cleanEmail)) {
      setRegError(
        'Please enter a valid Google email (@gmail.com, @googlemail.com, or Google Workspace domain).'
      );
      return;
    }

    const details: RegistrationDetails = {
      name: cleanName,
      mobile: regMobile,
      email: cleanEmail,
      govtType: regGovtType,
      stateUt: regStateUt,
      designation: cleanDesignation,
      organisation: cleanOrganisation
    };
    setSubmittedRegDetails(details);
    if (firebaseUid) {
      void createRegistrationRequestInFirestore(firebaseUid, details);
    }
    setShowRegisterModal(false);
    setShowRegisterSuccessModal(true);
    setRegError('');
    showToast('Registration submitted successfully!', 'success');
  };

  // Citation & Navigation History State
  const [citeItem, setCiteItem] = useState<ReadingListItem | null>(null);
  const [citationStyle, setCitationStyle] = useState<CitationStyle>('APA');
  const [navStack, setNavStack] = useState<NavHistoryEntry[]>([]);

  // Reading Lists State (Synced with Cloud Firestore when signed in)
  const [briefCart, setBriefCart] = useState<ReadingListItem[]>([]);
  const [customReadingLists, setCustomReadingLists] = useState<CustomReadingList[]>([]);

  useEffect(() => {
    if (!authReady || !firebaseUid) return;
    const unsubBrief = subscribeReadingListItems(firebaseUid, setBriefCart);
    const unsubCustom = subscribeCustomReadingLists(firebaseUid, setCustomReadingLists);
    const unsubHistory = subscribeSearchHistory(firebaseUid, setSearchHistory);
    return () => {
      unsubBrief();
      unsubCustom();
      unsubHistory();
    };
  }, [authReady, firebaseUid]);

  const [activeReadingListsTab, setActiveReadingListsTab] = useState<'default' | 'mylists'>(
    'default'
  );
  const [openAddToListItemId, setOpenAddToListItemId] = useState<string | null>(null);
  const [showCreateListModal, setShowCreateListModal] = useState(false);
  const [expandedCustomListId, setExpandedCustomListId] = useState<string | null>(null);
  const [newListName, setNewListName] = useState('');
  const [newListDescription, setNewListDescription] = useState('');

  const handleCreateReadingList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUid) {
      showToast('Please log in with Google to create custom reading lists.', 'info');
      setShowCreateListModal(false);
      setShowSettingsModal(true);
      return;
    }
    if (customReadingLists.length >= MAX_CUSTOM_LISTS) {
      showToast(`Maximum of ${MAX_CUSTOM_LISTS} reading lists allowed in My Lists.`, 'error');
      return;
    }
    const cleanName = capitalizeFirstLetter(newListName.trim());
    if (!cleanName) return;
    const newListId = `reading-list-${Date.now()}`;
    const cleanDesc = capitalizeSentences(newListDescription.trim());
    setNewListName('');
    setNewListDescription('');
    setShowCreateListModal(false);
    setActiveReadingListsTab('mylists');
    await createCustomListInFirestore(firebaseUid, {
      id: newListId,
      name: cleanName,
      description: cleanDesc
    });
    showToast(`Created reading list "${cleanName}"`, 'success');
  };

  const toggleItemInCustomList = async (listId: string, item: ReadingListItem) => {
    if (!firebaseUid) {
      showToast('Please log in with Google to manage custom reading lists.', 'info');
      setShowSettingsModal(true);
      return;
    }
    const targetList = customReadingLists.find((l) => l.id === listId);
    if (!targetList) return;
    const exists = targetList.items.some((i) => i.id === item.id);
    if (exists) {
      await removeItemFromCustomListInFirestore(firebaseUid, listId, item.id);
      showToast(`Removed from "${targetList.name}"`, 'info');
    } else {
      await addItemToCustomListInFirestore(firebaseUid, listId, item);
      showToast(`Added to "${targetList.name}"`, 'success');
    }
  };

  const handleDeleteCustomList = async (listId: string, listName: string) => {
    if (!firebaseUid) return;
    if (expandedCustomListId === listId) {
      setExpandedCustomListId(null);
    }
    await deleteCustomListInFirestore(firebaseUid, listId);
    showToast(`Removed reading list "${listName}"`, 'info');
  };

  const handleGoogleSignIn = async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const profile = await ensureUserProfile(cred.user);
      setFirebaseUid(cred.user.uid);
      setAuthUser(profile);
      setShowSettingsModal(false);
      showToast(`Signed in with Google as ${profile.name}`, 'success');
    } catch (error) {
      const code = (error as { code?: string } | null)?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showToast('Google sign-in was cancelled.', 'info');
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        showToast(
          'Add this domain under Firebase Console -> Authentication -> Authorized domains.',
          'error'
        );
        return;
      }
      showToast('Google sign-in failed. Please allow popups and try again.', 'error');
    }
  };

  const canManageDriveDocs =
    authUser.loggedIn &&
    (authUser.role === 'Admin' || authUser.role === 'Portal Admin');

  // Unified Search State
  const [unifiedQuery, setUnifiedQuery] = useState('');
  const [searchHintIndex, setSearchHintIndex] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSearchHintIndex((prev) => (prev + 1) % ROTATING_SEARCH_HINTS.length);
    }, 3000);
    return () => window.clearInterval(interval);
  }, []);

  const [selectedRepos, setSelectedRepos] = useState<SelectedRepos>({
    openalex: true,
    crossref: true,
    semanticscholar: true,
    europepmc: true,
    pubmed: true,
    doaj: true,
    core: true,
    datacite: true,
    openaire: true,
    worldbank: true,
    whoiris: true,
    orcid: true
  });

  const toggleRepoSelection = (repoId: RepoKey) => {
    setSelectedRepos((prev) => ({ ...prev, [repoId]: !prev[repoId] }));
  };

  const applySourceBundle = (repos: RepoKey[]) => {
    const repoSet = new Set(repos);
    const next = {} as SelectedRepos;
    REPOSITORY_OPTIONS.forEach((opt) => {
      next[opt.id] = repoSet.has(opt.id);
    });
    setSelectedRepos(next);
  };

  const [searchOptions, setSearchOptions] = useState<SearchQueryOptions>({
    exactPhrase: false,
    booleanMode: 'AND'
  });

  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>(() =>
    loadFromStorage<SearchHistoryItem[]>(STORAGE_KEYS.SEARCH_HISTORY, [])
  );
  const [isCheckingAlerts, setIsCheckingAlerts] = useState(false);

  useEffect(() => {
    if (firebaseUid) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.SEARCH_HISTORY,
        JSON.stringify(searchHistory)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [searchHistory, firebaseUid]);

  const [papers, setPapers] = useState<Paper[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [repoStatuses, setRepoStatuses] = useState<RepoSearchStatus[]>([]);
  const [searchProgress, setSearchProgress] = useState({ completed: 0, total: 0 });
  const searchRunIdRef = useRef(0);
  const searchSessionRef = useRef<SearchPaginationSession | null>(null);
  const [resultsTab, setResultsTab] = useState<ResultsSubTab>('ALL');
  const [yearFilter, setYearFilter] = useState('ALL');
  const [yearRange, setYearRange] = useState<{ min: number; max: number } | null>(null);
  const [oaOnly, setOaOnly] = useState(false);
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('RELEVANCE');
  const [expandedAbstracts, setExpandedAbstracts] = useState<Record<string, boolean>>({});

  // Internal Drive Repository State (Merged with Cloud Firestore public docs)
  const [remoteDriveDocs, setRemoteDriveDocs] = useState<DriveDoc[]>([]);

  useEffect(() => {
    const unsubDrive = subscribePublicDriveDocs(setRemoteDriveDocs);
    return () => unsubDrive();
  }, []);

  const driveDocs = useMemo(() => {
    const seen = new Set<string>();
    const merged: DriveDoc[] = [];
    for (const d of [...remoteDriveDocs, ...INITIAL_DRIVE_DOCS]) {
      if (seen.has(d.id)) continue;
      seen.add(d.id);
      merged.push(d);
    }
    return merged;
  }, [remoteDriveDocs]);

  const [driveSearch, setDriveSearch] = useState('');
  const [driveCategory, setDriveCategory] = useState('ALL');
  const [driveStateFilter, setDriveStateFilter] = useState('ALL');
  const [previewDriveDoc, setPreviewDriveDoc] = useState<DriveDoc | null>(null);
  const [showAddDriveModal, setShowAddDriveModal] = useState(false);
  const [newDriveTitle, setNewDriveTitle] = useState('');
  const [newDriveCategory, setNewDriveCategory] = useState('SOPs & Guidelines');
  const [newDriveState, setNewDriveState] = useState('National');
  const [newDriveAbstract, setNewDriveAbstract] = useState('');

  // Brief Synthesis State
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [generatedBrief, setGeneratedBrief] = useState<GeneratedBrief | null>(null);

  const isInBriefCart = (id: string) =>
    authUser.loggedIn && briefCart.some((item) => item.id === id);

  const toggleBriefItem = async (item: ReadingListItem) => {
    if (!firebaseUid || !authUser.loggedIn) {
      showToast('Please log in with Google to save items to your Reading List.', 'info');
      setShowSettingsModal(true);
      return;
    }
    const exists = briefCart.some((i) => i.id === item.id);
    if (exists) {
      await removeReadingListItem(firebaseUid, item.id);
      showToast('Removed from Default Reading List', 'info');
    } else {
      await addReadingListItem(firebaseUid, item);
      showToast('Saved to Default Reading List', 'success');
    }
  };

  // Researcher & ORCID Lookup State
  const [unifiedOrcidMatches, setUnifiedOrcidMatches] = useState<OrcidMatch[]>([]);
  const [researcherQuery, setResearcherQuery] = useState('');
  const [orcidInput, setOrcidInput] = useState('');
  const [researcherLoading, setResearcherLoading] = useState(false);
  const [researcherError, setResearcherError] = useState<string | null>(null);
  const [researcherProfile, setResearcherProfile] = useState<ResearcherProfile | null>(null);
  const [researcherWorks, setResearcherWorks] = useState<Paper[]>([]);

  // Pagination States
  const [papersPage, setPapersPage] = useState(1);
  const [resultsOrcidPage, setResultsOrcidPage] = useState(1);
  const [driveRepoPage, setDriveRepoPage] = useState(1);
  const [readingListPage, setReadingListPage] = useState(1);
  const [facultyWorksPage, setFacultyWorksPage] = useState(1);

  const recordSearchHistory = (
    q: string,
    opts: SearchQueryOptions,
    foundPapers: Paper[]
  ) => {
    const clean = q.trim();
    if (!clean || clean.toLowerCase().startsWith('citations of:')) return;
    const now = Date.now();
    const paperKeys = foundPapers
      .slice(0, 100)
      .map((p) => (p.doi ? `doi:${p.doi}` : p.id));

    const existing = searchHistory.find(
      (item) =>
        item.query.toLowerCase() === clean.toLowerCase() &&
        item.exactPhrase === opts.exactPhrase &&
        item.booleanMode === opts.booleanMode
    );
    const updatedItem: SearchHistoryItem = {
      id: existing?.id || `sh-${now}-${Math.random().toString(36).slice(2, 6)}`,
      query: clean,
      exactPhrase: opts.exactPhrase,
      booleanMode: opts.booleanMode,
      resultCount: foundPapers.length,
      timestamp: now,
      isAlert: existing?.isAlert || false,
      lastCheckedTimestamp: now,
      latestPaperIds: paperKeys,
      newCount: 0
    };

    if (firebaseUid) {
      void upsertSearchHistoryInFirestore(firebaseUid, updatedItem);
      return;
    }

    setSearchHistory((prev) => {
      const rest = prev.filter((item) => item.id !== updatedItem.id);
      const combined = [updatedItem, ...rest];
      const alerts = combined.filter((i) => i.isAlert);
      const nonAlerts = combined.filter((i) => !i.isAlert).slice(0, 12);
      return [...alerts, ...nonAlerts].sort((a, b) => b.timestamp - a.timestamp);
    });
  };

  const toggleSearchAlert = (
    q: string,
    opts: SearchQueryOptions,
    currentPapers: Paper[] = papers
  ) => {
    const clean = q.trim();
    if (!clean) return;
    const now = Date.now();
    const existing = searchHistory.find(
      (item) =>
        item.query.toLowerCase() === clean.toLowerCase() &&
        item.exactPhrase === opts.exactPhrase &&
        item.booleanMode === opts.booleanMode
    );

    if (existing) {
      const nextIsAlert = !existing.isAlert;
      const nextItem: SearchHistoryItem = {
        ...existing,
        isAlert: nextIsAlert,
        newCount: 0,
        lastCheckedTimestamp: now,
        latestPaperIds:
          currentPapers.length > 0
            ? currentPapers.slice(0, 100).map((p) => (p.doi ? `doi:${p.doi}` : p.id))
            : existing.latestPaperIds
      };
      if (firebaseUid) {
        void upsertSearchHistoryInFirestore(firebaseUid, nextItem);
      } else {
        setSearchHistory((prev) =>
          prev.map((item) => (item.id === existing.id ? nextItem : item))
        );
      }
      showToast(
        nextIsAlert
          ? `Saved alert for "${clean}"`
          : `Removed alert for "${clean}"`,
        nextIsAlert ? 'success' : 'info'
      );
      return;
    }

    const newAlert: SearchHistoryItem = {
      id: `sh-${now}-${Math.random().toString(36).slice(2, 6)}`,
      query: clean,
      exactPhrase: opts.exactPhrase,
      booleanMode: opts.booleanMode,
      resultCount: currentPapers.length,
      timestamp: now,
      isAlert: true,
      lastCheckedTimestamp: now,
      latestPaperIds: currentPapers
        .slice(0, 100)
        .map((p) => (p.doi ? `doi:${p.doi}` : p.id)),
      newCount: 0
    };
    if (firebaseUid) {
      void upsertSearchHistoryInFirestore(firebaseUid, newAlert);
    } else {
      setSearchHistory((prev) => [newAlert, ...prev]);
    }
    showToast(`Saved alert for "${clean}"`, 'success');
  };

  const removeHistoryItem = (id: string) => {
    if (firebaseUid) {
      void deleteSearchHistoryInFirestore(firebaseUid, id);
    } else {
      setSearchHistory((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const clearRecentHistory = () => {
    if (firebaseUid) {
      const toRemove = searchHistory.filter((item) => !item.isAlert);
      toRemove.forEach((item) => {
        void deleteSearchHistoryInFirestore(firebaseUid, item.id);
      });
    } else {
      setSearchHistory((prev) => prev.filter((item) => item.isAlert));
    }
    showToast('Cleared recent searches (saved alerts kept)', 'info');
  };

  const checkSavedAlerts = async () => {
    const alerts = searchHistory.filter((item) => item.isAlert);
    if (alerts.length === 0 || isCheckingAlerts) return;
    setIsCheckingAlerts(true);
    let totalNew = 0;

    try {
      const updates = new Map<
        string,
        { newCount: number; resultCount: number; lastCheckedTimestamp: number }
      >();
      await Promise.allSettled(
        alerts.slice(0, 5).map(async (alert) => {
          const res = await federatedSearch(alert.query, selectedRepos, {
            exactPhrase: alert.exactPhrase,
            booleanMode: alert.booleanMode
          });
          const newCount = countNewPapersSince(res.papers, alert.latestPaperIds);
          totalNew += newCount;
          updates.set(alert.id, {
            newCount,
            resultCount: res.papers.length,
            lastCheckedTimestamp: Date.now()
          });
        })
      );

      if (firebaseUid) {
        alerts.forEach((alert) => {
          const u = updates.get(alert.id);
          if (u) {
            void upsertSearchHistoryInFirestore(firebaseUid, {
              ...alert,
              newCount: u.newCount,
              resultCount: u.resultCount,
              lastCheckedTimestamp: u.lastCheckedTimestamp
            });
          }
        });
      } else {
        setSearchHistory((prev) =>
          prev.map((item) => {
            const u = updates.get(item.id);
            return u
              ? {
                  ...item,
                  newCount: u.newCount,
                  resultCount: u.resultCount,
                  lastCheckedTimestamp: u.lastCheckedTimestamp
                }
              : item;
          })
        );
      }

      showToast(
        totalNew > 0
          ? `Found ${totalNew} new matching paper(s) across ${alerts.length} saved alert(s).`
          : `Checked ${alerts.length} saved alert(s) — everything is up to date.`,
        totalNew > 0 ? 'success' : 'info'
      );
    } finally {
      setIsCheckingAlerts(false);
    }
  };

  const executeUnifiedSearch = async (
    overrideQuery?: string,
    navigateToResults = true,
    overrideOptions?: SearchQueryOptions
  ) => {
    const q = (overrideQuery ?? unifiedQuery).trim();
    if (!q) {
      showToast('Please enter a search keyword, DOI, or author name.', 'error');
      return;
    }
    if (!Object.values(selectedRepos).some(Boolean)) {
      showToast('Select at least one repository source to search.', 'error');
      return;
    }

    const activeOptions = overrideOptions ?? searchOptions;
    if (overrideOptions) {
      setSearchOptions(overrideOptions);
    }

    const runId = searchRunIdRef.current + 1;
    searchRunIdRef.current = runId;
    searchSessionRef.current = null;
    setIsLoadingMore(false);

    setSourceFilter('ALL');
    setPapers([]);
    setUnifiedOrcidMatches([]);
    setIsSearching(true);
    setPapersPage(1);
    setResultsOrcidPage(1);
    if (overrideQuery !== undefined) {
      setUnifiedQuery(overrideQuery);
    }

    if (navigateToResults) {
      if (activeTab !== 'results') {
        setNavStack((prev) => pushNavEntry(prev, { tab: activeTab }));
      }
      setActiveTab('results');
    }

    const result = await federatedSearch(
      q,
      selectedRepos,
      activeOptions,
      (progress) => {
        if (searchRunIdRef.current !== runId) return;
        setPapers(progress.papers);
        setUnifiedOrcidMatches(selectedRepos.orcid ? progress.orcidMatches : []);
        setRepoStatuses(progress.statuses);
        setSearchProgress({
          completed: progress.completedCount,
          total: progress.totalCount
        });
      }
    );

    if (searchRunIdRef.current !== runId) return;

    searchSessionRef.current = result.session;
    setPapers(result.papers);
    setUnifiedOrcidMatches(selectedRepos.orcid ? result.orcidMatches : []);
    setRepoStatuses(result.statuses);
    setIsSearching(false);
    recordSearchHistory(q, activeOptions, result.papers);
  };

  const handleLoadMorePapers = async () => {
    const session = searchSessionRef.current;
    if (!session || isSearching || isLoadingMore) return;
    const runId = searchRunIdRef.current;
    setIsLoadingMore(true);
    try {
      const res = await loadMorePapers(session, sourceFilter, (progress) => {
        if (searchRunIdRef.current !== runId) return;
        setPapers(progress.papers);
        setRepoStatuses(progress.statuses);
      });
      if (searchRunIdRef.current !== runId) return;
      setPapers(res.papers);
      setRepoStatuses(res.statuses);
      if (res.addedPaperCount > 0) {
        showToast(
          `Loaded ${res.addedPaperCount} additional unique paper(s).`,
          'success'
        );
      } else {
        showToast('No additional unique papers were returned in this batch.', 'info');
      }
    } finally {
      if (searchRunIdRef.current === runId) {
        setIsLoadingMore(false);
      }
    }
  };

  const executeCitedBySearch = async (paper: Paper) => {
    if (!paper?.citations) return;
    setNavStack((prev) =>
      pushNavEntry(prev, {
        tab: activeTab,
        resultsSnapshot:
          activeTab === 'results'
            ? {
                query: unifiedQuery,
                papers,
                orcidMatches: unifiedOrcidMatches,
                repoStatuses,
                resultsTab,
                yearFilter,
                oaOnly,
                sourceFilter,
                sortBy
              }
            : undefined
      })
    );

    searchSessionRef.current = null;
    setRepoStatuses([]);
    setIsLoadingMore(false);
    setIsSearching(true);
    setPapersPage(1);
    setResultsTab('PAPERS');
    setUnifiedQuery(`Citations of: ${paper.title}`);
    setActiveTab('results');

    const citing = await fetchCitingWorks(paper);
    if (citing) {
      setPapers(citing);
      setIsSearching(false);
      return;
    }
    await executeUnifiedSearch(paper.title, false);
  };

  const lookupResearcher = async (nameQuery: string, orcidId: string) => {
    const cleanName = nameQuery.trim();
    const cleanOrcid = orcidId.trim();
    if (!cleanName && !cleanOrcid) {
      setResearcherError('Please enter a researcher name or 16-digit ORCID iD.');
      return;
    }
    setResearcherLoading(true);
    setResearcherError(null);
    setResearcherWorks([]);
    setFacultyWorksPage(1);

    const res = await fetchResearcherProfile(cleanName, cleanOrcid);
    setResearcherProfile(res.profile);
    setResearcherWorks(res.works);
    setResearcherError(res.error);
    setResearcherLoading(false);
  };

  const handleGenerateBrief = () => {
    if (briefCart.length === 0) return;
    setIsGeneratingBrief(true);
    window.setTimeout(() => {
      setGeneratedBrief(buildStructuredBrief(briefCart));
      setIsGeneratingBrief(false);
      showToast('Structured Policy Brief generated from Reading List', 'success');
    }, 350);
  };

  useEffect(() => {
    setPapersPage(1);
  }, [yearFilter, yearRange, oaOnly, sourceFilter, sortBy, resultsTab]);

  useEffect(() => {
    setDriveRepoPage(1);
  }, [driveSearch, driveCategory, driveStateFilter]);

  const availableYears = useMemo(() => {
    return Array.from(
      new Set(
        papers
          .map((p) => Number(p.year))
          .filter((y) => Number.isInteger(y) && y > 1000 && y <= 2100)
      )
    ).sort((a, b) => a - b);
  }, [papers]);

  const minAvailableYear = availableYears.length > 0 ? availableYears[0] : null;
  const maxAvailableYear =
    availableYears.length > 0 ? availableYears[availableYears.length - 1] : null;

  useEffect(() => {
    setYearFilter('ALL');
    if (
      availableYears.length >= 10 &&
      minAvailableYear !== null &&
      maxAvailableYear !== null
    ) {
      setYearRange({ min: minAvailableYear, max: maxAvailableYear });
    } else {
      setYearRange(null);
    }
  }, [availableYears, minAvailableYear, maxAvailableYear]);

  const filteredPapers = useMemo(
    () =>
      filterAndSortPapers(papers, {
        query: unifiedQuery,
        availableYearsCount: availableYears.length,
        minAvailableYear,
        maxAvailableYear,
        yearRange,
        yearFilter,
        oaOnly,
        sourceFilter,
        sortBy
      }),
    [
      papers,
      unifiedQuery,
      availableYears.length,
      minAvailableYear,
      maxAvailableYear,
      yearRange,
      yearFilter,
      oaOnly,
      sourceFilter,
      sortBy
    ]
  );

  const filteredDriveDocs = useMemo(() => {
    const q = (activeTab === 'results' ? unifiedQuery : driveSearch).trim().toLowerCase();
    return driveDocs.filter((doc) => {
      if (activeTab === 'drive') {
        if (driveCategory !== 'ALL' && doc.category !== driveCategory) return false;
        if (driveStateFilter !== 'ALL' && doc.state !== driveStateFilter) return false;
      }
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.abstract.toLowerCase().includes(q) ||
        doc.code.toLowerCase().includes(q) ||
        doc.category.toLowerCase().includes(q) ||
        doc.state.toLowerCase().includes(q)
      );
    });
  }, [driveDocs, activeTab, unifiedQuery, driveSearch, driveCategory, driveStateFilter]);

  const paginatedPapers = useMemo(
    () =>
      filteredPapers.slice((papersPage - 1) * ITEMS_PER_PAGE, papersPage * ITEMS_PER_PAGE),
    [filteredPapers, papersPage]
  );
  const paginatedDriveRepoDocs = useMemo(
    () =>
      filteredDriveDocs.slice(
        (driveRepoPage - 1) * ITEMS_PER_PAGE,
        driveRepoPage * ITEMS_PER_PAGE
      ),
    [filteredDriveDocs, driveRepoPage]
  );
  const paginatedReadingList = useMemo(
    () =>
      briefCart.slice(
        (readingListPage - 1) * ITEMS_PER_PAGE,
        readingListPage * ITEMS_PER_PAGE
      ),
    [briefCart, readingListPage]
  );
  const paginatedResearcherWorks = useMemo(
    () =>
      researcherWorks.slice(
        (facultyWorksPage - 1) * ITEMS_PER_PAGE,
        facultyWorksPage * ITEMS_PER_PAGE
      ),
    [researcherWorks, facultyWorksPage]
  );

  const navigateTo = (nextTab: ActiveTab) => {
    if (nextTab === 'home') {
      searchRunIdRef.current += 1;
      setIsSearching(false);
      setNavStack([]);
      setActiveTab('home');
      return;
    }
    if (nextTab === activeTab) return;
    setNavStack((prev) => pushNavEntry(prev, { tab: activeTab }));
    setActiveTab(nextTab);
  };

  const handleGoBack = () => {
    if (activeTab === 'results') {
      searchRunIdRef.current += 1;
      setIsSearching(false);
    }
    const { entry, nextStack } = popNavEntry(navStack);
    setNavStack(nextStack);
    if (!entry) {
      setActiveTab('home');
      return;
    }
    if (entry.resultsSnapshot) {
      setUnifiedQuery(entry.resultsSnapshot.query);
      setPapers(entry.resultsSnapshot.papers);
      setUnifiedOrcidMatches(entry.resultsSnapshot.orcidMatches);
      if (entry.resultsSnapshot.repoStatuses) {
        setRepoStatuses(entry.resultsSnapshot.repoStatuses);
      }
      setResultsTab(entry.resultsSnapshot.resultsTab);
      setYearFilter(entry.resultsSnapshot.yearFilter);
      setOaOnly(entry.resultsSnapshot.oaOnly);
      setSourceFilter(entry.resultsSnapshot.sourceFilter);
      setSortBy(entry.resultsSnapshot.sortBy);
    }
    if (entry.facultySnapshot) {
      setResearcherQuery(entry.facultySnapshot.query);
      setOrcidInput(entry.facultySnapshot.orcidInput);
      setResearcherProfile(entry.facultySnapshot.profile);
      setResearcherWorks(entry.facultySnapshot.works);
      setResearcherError(entry.facultySnapshot.error);
      setFacultyWorksPage(1);
    }
    setActiveTab(entry.tab);
  };

  const handleOpenResearcherFromContext = (name: string, orcid = '') => {
    if (activeTab === 'faculty') {
      setNavStack((prev) =>
        pushNavEntry(prev, {
          tab: 'faculty',
          facultySnapshot: {
            query: researcherQuery,
            orcidInput,
            profile: researcherProfile,
            works: researcherWorks,
            error: researcherError
          }
        })
      );
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      setNavStack((prev) => pushNavEntry(prev, { tab: activeTab }));
    }
    setResearcherQuery(name);
    setOrcidInput(orcid);
    void lookupResearcher(name, orcid);
    setActiveTab('faculty');
  };

  const handleOpenResearcherLookup = () => {
    setResearcherQuery('');
    setOrcidInput('');
    setResearcherProfile(null);
    setResearcherWorks([]);
    setResearcherError(null);
    setFacultyWorksPage(1);
    navigateTo('faculty');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl border bg-slate-900 text-white border-slate-700 text-sm"
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-sky-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <Header
        setActiveTab={navigateTo}
        authUser={authUser}
        showSettingsModal={showSettingsModal}
        setShowSettingsModal={setShowSettingsModal}
        onSignOut={() => {
          void signOut(auth).then(() => {
            setShowSettingsModal(false);
            showToast('Signed out', 'info');
          });
        }}
        onOpenBetaInfo={() => setShowBetaInfoModal(true)}
      />

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-20 sm:pb-20 lg:pb-20 max-w-7xl mx-auto w-full flex flex-col">
        {activeTab === 'home' && (
          <HomeView
            unifiedQuery={unifiedQuery}
            setUnifiedQuery={setUnifiedQuery}
            searchHintIndex={searchHintIndex}
            selectedRepos={selectedRepos}
            toggleRepoSelection={toggleRepoSelection}
            applySourceBundle={applySourceBundle}
            searchOptions={searchOptions}
            setSearchOptions={setSearchOptions}
            searchHistory={searchHistory}
            isCheckingAlerts={isCheckingAlerts}
            onToggleAlert={(item) =>
              toggleSearchAlert(
                item.query,
                { exactPhrase: item.exactPhrase, booleanMode: item.booleanMode },
                []
              )
            }
            onRemoveHistoryItem={removeHistoryItem}
            onClearRecentHistory={clearRecentHistory}
            onCheckSavedAlerts={() => void checkSavedAlerts()}
            isSearching={isSearching}
            onSearchSubmit={(q, opts) => void executeUnifiedSearch(q, true, opts)}
            onClearSearch={() => {
              setUnifiedQuery('');
            }}
            onOpenBetaInfo={() => setShowBetaInfoModal(true)}
          />
        )}

        {activeTab === 'results' && (
          <ResultsView
            unifiedQuery={unifiedQuery}
            papers={papers}
            filteredPapers={filteredPapers}
            paginatedPapers={paginatedPapers}
            unifiedOrcidMatches={unifiedOrcidMatches}
            selectedRepos={selectedRepos}
            isSearching={isSearching}
            isLoadingMore={isLoadingMore}
            onLoadMorePapers={() => void handleLoadMorePapers()}
            repoStatuses={repoStatuses}
            searchProgress={searchProgress}
            searchOptions={searchOptions}
            setSearchOptions={setSearchOptions}
            isAlertSaved={searchHistory.some(
              (item) =>
                item.isAlert &&
                item.query.toLowerCase() === unifiedQuery.trim().toLowerCase() &&
                item.exactPhrase === searchOptions.exactPhrase &&
                item.booleanMode === searchOptions.booleanMode
            )}
            onToggleCurrentAlert={() =>
              toggleSearchAlert(unifiedQuery, searchOptions, papers)
            }
            onRefineSearch={(q, opts) => void executeUnifiedSearch(q, false, opts)}
            resultsTab={resultsTab}
            availableYears={availableYears}
            minAvailableYear={minAvailableYear}
            maxAvailableYear={maxAvailableYear}
            yearFilter={yearFilter}
            setYearFilter={setYearFilter}
            yearRange={yearRange}
            setYearRange={setYearRange}
            sourceFilter={sourceFilter}
            setSourceFilter={setSourceFilter}
            sortBy={sortBy}
            setSortBy={setSortBy}
            oaOnly={oaOnly}
            setOaOnly={setOaOnly}
            expandedAbstracts={expandedAbstracts}
            setExpandedAbstracts={setExpandedAbstracts}
            papersPage={papersPage}
            setPapersPage={setPapersPage}
            briefCartCount={authUser.loggedIn ? briefCart.length : 0}
            isInBriefCart={isInBriefCart}
            toggleBriefItem={toggleBriefItem}
            executeCitedBySearch={(p) => void executeCitedBySearch(p)}
            onSelectAuthor={(name, orcid) =>
              handleOpenResearcherFromContext(name, orcid || '')
            }
            onOpenAllResearchers={() => {
              setResultsOrcidPage(1);
              navigateTo('researchers');
            }}
            onCitePaper={(paper) => {
              setCiteItem(paper);
              setCitationStyle('APA');
            }}
            onBack={handleGoBack}
            onNavigate={navigateTo}
          />
        )}

        {activeTab === 'researchers' && (
          <ResearcherMatchesView
            unifiedQuery={unifiedQuery}
            matches={unifiedOrcidMatches}
            currentPage={resultsOrcidPage}
            setPage={setResultsOrcidPage}
            onSelectAuthor={(name, orcid) =>
              handleOpenResearcherFromContext(name, orcid || '')
            }
            onOpenResearcherLookup={handleOpenResearcherLookup}
            onBackToResults={handleGoBack}
          />
        )}

        {activeTab === 'drive' && (
          <DriveRepositoryView
            driveSearch={driveSearch}
            setDriveSearch={setDriveSearch}
            driveCategory={driveCategory}
            setDriveCategory={setDriveCategory}
            driveStateFilter={driveStateFilter}
            setDriveStateFilter={setDriveStateFilter}
            filteredDriveDocs={filteredDriveDocs}
            paginatedDriveRepoDocs={paginatedDriveRepoDocs}
            driveRepoPage={driveRepoPage}
            setDriveRepoPage={setDriveRepoPage}
            canManageDriveDocs={canManageDriveDocs}
            onOpenAddModal={() => setShowAddDriveModal(true)}
            onPreviewDoc={(doc) => setPreviewDriveDoc(doc)}
            isInBriefCart={isInBriefCart}
            toggleBriefItem={toggleBriefItem}
            onBack={handleGoBack}
          />
        )}

        {activeTab === 'brief' && (
          <ReadingListsView
            briefCart={briefCart}
            paginatedReadingList={paginatedReadingList}
            readingListPage={readingListPage}
            setReadingListPage={setReadingListPage}
            customReadingLists={customReadingLists}
            activeReadingListsTab={activeReadingListsTab}
            setActiveReadingListsTab={setActiveReadingListsTab}
            openAddToListItemId={openAddToListItemId}
            setOpenAddToListItemId={setOpenAddToListItemId}
            expandedCustomListId={expandedCustomListId}
            setExpandedCustomListId={setExpandedCustomListId}
            expandedAbstracts={expandedAbstracts}
            setExpandedAbstracts={setExpandedAbstracts}
            onOpenCreateListModal={() => {
              if (customReadingLists.length >= MAX_CUSTOM_LISTS) {
                showToast(`Maximum of ${MAX_CUSTOM_LISTS} lists reached.`, 'error');
                return;
              }
              setNewListName('');
              setNewListDescription('');
              setShowCreateListModal(true);
            }}
            onToggleItemInCustomList={toggleItemInCustomList}
            onDeleteCustomList={handleDeleteCustomList}
            onToggleBriefItem={toggleBriefItem}
            onPreviewDriveDoc={(doc) => setPreviewDriveDoc(doc)}
            onCiteItem={(item) => {
              setCiteItem(item);
              setCitationStyle('APA');
            }}
            onSelectAuthor={(name) => handleOpenResearcherFromContext(name, '')}
            onCitedBySearch={(p) => void executeCitedBySearch(p)}
            isGeneratingBrief={isGeneratingBrief}
            generatedBrief={generatedBrief}
            onGenerateBrief={handleGenerateBrief}
            onBack={handleGoBack}
          />
        )}

        {activeTab === 'faculty' && (
          <FacultyTrackerView
            researcherQuery={researcherQuery}
            setResearcherQuery={setResearcherQuery}
            orcidInput={orcidInput}
            setOrcidInput={setOrcidInput}
            researcherLoading={researcherLoading}
            researcherError={researcherError}
            researcherProfile={researcherProfile}
            researcherWorks={researcherWorks}
            paginatedResearcherWorks={paginatedResearcherWorks}
            facultyWorksPage={facultyWorksPage}
            setFacultyWorksPage={setFacultyWorksPage}
            suggestedAuthors={unifiedOrcidMatches.slice(0, 6)}
            onLookup={(name, orcid) => void lookupResearcher(name, orcid)}
            onSelectAuthor={(name, orcid) =>
              handleOpenResearcherFromContext(name, orcid || '')
            }
            onBack={handleGoBack}
            isInBriefCart={isInBriefCart}
            toggleBriefItem={toggleBriefItem}
          />
        )}
      </main>

      {/* Modals */}
      <CitationModal
        item={citeItem}
        style={citationStyle}
        setStyle={setCitationStyle}
        onClose={() => setCiteItem(null)}
        onCopied={() => showToast(`Copied ${citationStyle} citation`, 'success')}
      />

      <DrivePreviewModal
        doc={previewDriveDoc}
        onClose={() => setPreviewDriveDoc(null)}
        isInBriefCart={previewDriveDoc ? isInBriefCart(previewDriveDoc.id) : false}
        onToggleSave={toggleBriefItem}
      />

      <CreateListModal
        open={showCreateListModal}
        customCount={customReadingLists.length}
        newListName={newListName}
        setNewListName={setNewListName}
        newListDescription={newListDescription}
        setNewListDescription={setNewListDescription}
        onClose={() => setShowCreateListModal(false)}
        onSubmit={handleCreateReadingList}
      />

      <AddDriveDocModal
        open={showAddDriveModal}
        newDriveTitle={newDriveTitle}
        setNewDriveTitle={setNewDriveTitle}
        newDriveCategory={newDriveCategory}
        setNewDriveCategory={setNewDriveCategory}
        newDriveState={newDriveState}
        setNewDriveState={setNewDriveState}
        newDriveAbstract={newDriveAbstract}
        setNewDriveAbstract={setNewDriveAbstract}
        onClose={() => setShowAddDriveModal(false)}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!newDriveTitle.trim() || !firebaseUid) return;
          const newDoc: DriveDoc = {
            id: `drive-custom-${Date.now()}`,
            type: 'internal',
            category: newDriveCategory,
            state: newDriveState,
            title: newDriveTitle.trim(),
            code: `SPM-NIWAS/DOC/${new Date().getFullYear()}/${driveDocs.length + 1}`,
            year: new Date().getFullYear(),
            authors: [authUser.name || 'SPM-NIWAS Technical Cell'],
            venue: 'SPM-NIWAS Knowledge Repository',
            driveFolder: 'SPM-NIWAS_Knowledge_Repository/Uploaded',
            fileSize: '3.1 MB (PDF)',
            lastSynced: 'Just synced',
            abstract:
              newDriveAbstract.trim() ||
              'Internal technical reference indexed into SPM-NIWAS Knowledge Repository.',
            keyParameters: ['Indexed via Portal Admin']
          };
          await createDriveDocInFirestore(firebaseUid, newDoc);
          setNewDriveTitle('');
          setNewDriveAbstract('');
          setShowAddDriveModal(false);
          showToast('Added document to SPM-NIWAS Drive Repository', 'success');
        }}
      />

      <LoginModal
        open={showSettingsModal && !authUser.loggedIn}
        onClose={() => setShowSettingsModal(false)}
        onGoogleLogin={() => void handleGoogleSignIn()}
        onOpenRegister={() => {
          setShowSettingsModal(false);
          setShowRegisterModal(true);
        }}
      />

      <RegisterModal
        open={showRegisterModal}
        regGovtType={regGovtType}
        setRegGovtType={setRegGovtType}
        regStateUt={regStateUt}
        setRegStateUt={setRegStateUt}
        regName={regName}
        setRegName={setRegName}
        regDesignation={regDesignation}
        setRegDesignation={setRegDesignation}
        regOrganisation={regOrganisation}
        setRegOrganisation={setRegOrganisation}
        regMobile={regMobile}
        setRegMobile={setRegMobile}
        regEmail={regEmail}
        setRegEmail={setRegEmail}
        regError={regError}
        setRegError={setRegError}
        onClose={() => setShowRegisterModal(false)}
        onBackToLogin={() => {
          setShowRegisterModal(false);
          setShowSettingsModal(true);
        }}
        onSubmit={handleRegisterSubmit}
      />

      <RegisterSuccessModal
        open={showRegisterSuccessModal}
        details={submittedRegDetails}
        onClose={() => setShowRegisterSuccessModal(false)}
      />

      <BetaInfoModal
        open={showBetaInfoModal}
        onClose={() => setShowBetaInfoModal(false)}
      />
    </div>
  );
}
