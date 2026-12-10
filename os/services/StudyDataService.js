/**
 * ============================================================================
 *  StudyDataService.js — Offline-First Study Persistence & Firebase RTDB Sync
 * ============================================================================
 *  Manages persistent data for all VaultOS Education Suite apps:
 *   - VaultCards flashcard decks (with preloaded AP / SAT / Elements packs)
 *   - GradeLab GPA semesters & Final Exam calculator settings
 *   - EssayForge essay outlines & citations
 *   - Per-app Light Paper reading mode preferences
 *
 *  Syncs automatically to Firebase Realtime Database (`users/$uid/studyData`)
 *  for signed-in accounts and falls back seamlessly to `localStorage` for
 *  guest or offline sessions. Zero external AI APIs.
 * ============================================================================
 */

import Store from '../core/Store.js';

const LOCAL_KEY = 'vault_study_data_v1';
const SAVE_DEBOUNCE_MS = 650;

function makeId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function makeCard(id, front, back) {
  return {
    id,
    front,
    back,
    box: 1,
    nextReviewAt: 0,
    correct: 0,
    wrong: 0
  };
}

export function createStarterDecks() {
  const now = Date.now();
  return [
    {
      id: 'starter-ap-core',
      title: 'AP Core Terms (Bio & US History)',
      subject: 'AP Prep',
      starter: true,
      updatedAt: now,
      cards: [
        makeCard('ap1', 'Homeostasis', 'Maintenance of a stable internal environment despite external fluctuations via negative and positive feedback loops.'),
        makeCard('ap2', 'Allosteric Inhibition', 'Binding of a regulator molecule at a site other than an enzyme’s active site, changing enzyme shape and reducing activity.'),
        makeCard('ap3', 'Oxidative Phosphorylation', 'ATP synthesis in the inner mitochondrial membrane driven by the electron transport chain and chemiosmosis across ATP synthase.'),
        makeCard('ap4', 'Natural Selection', 'Differential survival and reproduction of individuals with heritable traits better suited to their environment.'),
        makeCard('ap5', 'Epigenetics', 'Heritable changes in gene expression (such as DNA methylation or histone acetylation) without altering the underlying DNA sequence.'),
        makeCard('ap6', 'Salutary Neglect', 'Unofficial 17th–18th century British policy of lax parliamentary enforcement in the American colonies, fostering colonial self-governance.'),
        makeCard('ap7', 'Federalism', 'Constitutional division of power between a central national government and regional state governments.'),
        makeCard('ap8', 'Mercantilism', 'Economic theory holding that a nation builds wealth by maximizing exports, accumulating bullion, and controlling colonial trade.'),
        makeCard('ap9', 'Checks and Balances', 'System in which legislative, executive, and judicial branches can limit one another to prevent concentration of power.'),
        makeCard('ap10', 'Gilded Age', 'Late-19th century US era marked by rapid industrialization, railroad expansion, political machines, and stark wealth inequality.'),
        makeCard('ap11', 'New Deal', 'Franklin D. Roosevelt’s 1930s programs focused on Relief, Recovery, and Reform to combat the Great Depression.'),
        makeCard('ap12', 'Containment Policy', 'Cold War US foreign policy aimed at preventing the geopolitical spread of Soviet communism (Truman Doctrine, Marshall Plan).')
      ]
    },
    {
      id: 'starter-sat-vocab',
      title: 'SAT High-Frequency Vocabulary',
      subject: 'English / SAT',
      starter: true,
      updatedAt: now - 1000,
      cards: [
        makeCard('sat1', 'Ubiquitous', 'Present, appearing, or found everywhere at the same time.'),
        makeCard('sat2', 'Ephemeral', 'Lasting for only a very short time; transitory.'),
        makeCard('sat3', 'Pragmatic', 'Dealing with things sensibly and realistically based on practical rather than theoretical considerations.'),
        makeCard('sat4', 'Ambiguous', 'Open to more than one interpretation; not having one obvious meaning.'),
        makeCard('sat5', 'Corroborate', 'Confirm or give support to a statement, theory, or finding with evidence.'),
        makeCard('sat6', 'Mitigate', 'Make something less severe, serious, or painful.'),
        makeCard('sat7', 'Bolster', 'Support, strengthen, or prop up an argument or structure.'),
        makeCard('sat8', 'Skeptical', 'Not easily convinced; having doubts or reservations.'),
        makeCard('sat9', 'Nuance', 'A subtle difference in or shade of meaning, expression, or sound.'),
        makeCard('sat10', 'Disparate', 'Essentially different in kind; not able to be compared.'),
        makeCard('sat11', 'Inadvertent', 'Not resulting from or achieved through deliberate planning; unintentional.'),
        makeCard('sat12', 'Resilient', 'Able to withstand or recover quickly from difficult conditions.')
      ]
    },
    {
      id: 'starter-elements',
      title: 'Periodic Elements (Atomic #1–20)',
      subject: 'Chemistry',
      starter: true,
      updatedAt: now - 2000,
      cards: [
        makeCard('el1', 'H (Atomic #1)', 'Hydrogen — 1.008 g/mol · Reactive nonmetal · 1s¹'),
        makeCard('el2', 'He (Atomic #2)', 'Helium — 4.003 g/mol · Noble gas · 1s²'),
        makeCard('el3', 'Li (Atomic #3)', 'Lithium — 6.94 g/mol · Alkali metal · [He] 2s¹'),
        makeCard('el4', 'Be (Atomic #4)', 'Beryllium — 9.012 g/mol · Alkaline earth metal · [He] 2s²'),
        makeCard('el5', 'B (Atomic #5)', 'Boron — 10.81 g/mol · Metalloid · [He] 2s² 2p¹'),
        makeCard('el6', 'C (Atomic #6)', 'Carbon — 12.011 g/mol · Nonmetal · [He] 2s² 2p²'),
        makeCard('el7', 'N (Atomic #7)', 'Nitrogen — 14.007 g/mol · Nonmetal · [He] 2s² 2p³'),
        makeCard('el8', 'O (Atomic #8)', 'Oxygen — 15.999 g/mol · Nonmetal · [He] 2s² 2p⁴'),
        makeCard('el9', 'F (Atomic #9)', 'Fluorine — 18.998 g/mol · Halogen · [He] 2s² 2p⁵'),
        makeCard('el10', 'Ne (Atomic #10)', 'Neon — 20.180 g/mol · Noble gas · [He] 2s² 2p⁶'),
        makeCard('el11', 'Na (Atomic #11)', 'Sodium — 22.990 g/mol · Alkali metal · [Ne] 3s¹'),
        makeCard('el12', 'Mg (Atomic #12)', 'Magnesium — 24.305 g/mol · Alkaline earth metal · [Ne] 3s²'),
        makeCard('el13', 'Al (Atomic #13)', 'Aluminum — 26.982 g/mol · Post-transition metal · [Ne] 3s² 3p¹'),
        makeCard('el14', 'Si (Atomic #14)', 'Silicon — 28.085 g/mol · Metalloid · [Ne] 3s² 3p²'),
        makeCard('el15', 'P (Atomic #15)', 'Phosphorus — 30.974 g/mol · Nonmetal · [Ne] 3s² 3p³'),
        makeCard('el16', 'S (Atomic #16)', 'Sulfur — 32.06 g/mol · Nonmetal · [Ne] 3s² 3p⁴'),
        makeCard('el17', 'Cl (Atomic #17)', 'Chlorine — 35.45 g/mol · Halogen · [Ne] 3s² 3p⁵'),
        makeCard('el18', 'Ar (Atomic #18)', 'Argon — 39.948 g/mol · Noble gas · [Ne] 3s² 3p⁶'),
        makeCard('el19', 'K (Atomic #19)', 'Potassium — 39.098 g/mol · Alkali metal · [Ar] 4s¹'),
        makeCard('el20', 'Ca (Atomic #20)', 'Calcium — 40.078 g/mol · Alkaline earth metal · [Ar] 4s²')
      ]
    }
  ];
}

function createDefaultStudyData() {
  return {
    version: 1,
    updatedAt: Date.now(),
    flashcardDecks: createStarterDecks(),
    gpaTerms: [
      {
        id: 'term-current',
        name: 'Current Semester',
        courses: [
          { id: 'c1', name: 'AP English Language', credits: 1, level: 'ap', grade: 'A-' },
          { id: 'c2', name: 'Honors Chemistry', credits: 1, level: 'honors', grade: 'A' },
          { id: 'c3', name: 'AP Calculus AB', credits: 1, level: 'ap', grade: 'B+' },
          { id: 'c4', name: 'US History', credits: 1, level: 'regular', grade: 'A' }
        ]
      }
    ],
    finalCalc: {
      currentGrade: 88.5,
      targetGrade: 90,
      finalWeight: 20
    },
    essays: [
      {
        id: 'essay-starter',
        title: 'Argumentative Essay Outline',
        wordGoal: 800,
        updatedAt: Date.now(),
        sections: [
          {
            id: 'sec-intro',
            heading: 'Introduction & Thesis',
            notes: 'Hook reader, establish historical or scientific context, end with a clear defensible thesis claim.',
            draft: ''
          },
          {
            id: 'sec-b1',
            heading: 'Body Paragraph 1 — Primary Evidence',
            notes: 'Topic sentence, embedded quote/data, and 2–3 sentences analyzing how it proves the thesis.',
            draft: ''
          },
          {
            id: 'sec-b2',
            heading: 'Body Paragraph 2 — Supporting Perspective',
            notes: 'Second distinct line of reasoning with cited evidence and transition.',
            draft: ''
          },
          {
            id: 'sec-counter',
            heading: 'Counterargument & Rebuttal',
            notes: 'Acknowledge the strongest opposing view fairly, then explain why your thesis remains stronger.',
            draft: ''
          },
          {
            id: 'sec-conc',
            heading: 'Conclusion',
            notes: 'Restate thesis in fresh words and explain the broader implication.',
            draft: ''
          }
        ],
        citations: []
      }
    ],
    paperModes: {}
  };
}

function clone(val) {
  try {
    return JSON.parse(JSON.stringify(val));
  } catch {
    return val;
  }
}

function normalizeStudyData(raw) {
  const def = createDefaultStudyData();
  if (!raw || typeof raw !== 'object') return def;

  const decks = Array.isArray(raw.flashcardDecks)
    ? raw.flashcardDecks
        .filter((d) => d && typeof d.title === 'string')
        .slice(0, 60)
        .map((d) => ({
          id: String(d.id || makeId('deck')).slice(0, 64),
          title: d.title.trim().slice(0, 80) || 'Untitled Deck',
          subject: String(d.subject || 'General').trim().slice(0, 36),
          starter: Boolean(d.starter),
          updatedAt: Number(d.updatedAt) || Date.now(),
          cards: Array.isArray(d.cards)
            ? d.cards
                .filter((c) => c && (c.front || c.back))
                .slice(0, 300)
                .map((c) => ({
                  id: String(c.id || makeId('card')).slice(0, 64),
                  front: String(c.front || '').slice(0, 500),
                  back: String(c.back || '').slice(0, 800),
                  box: Math.max(1, Math.min(5, Math.round(Number(c.box) || 1))),
                  nextReviewAt: Number(c.nextReviewAt) || 0,
                  correct: Math.max(0, Math.round(Number(c.correct) || 0)),
                  wrong: Math.max(0, Math.round(Number(c.wrong) || 0))
                }))
            : []
        }))
    : def.flashcardDecks;

  const gpaTerms = Array.isArray(raw.gpaTerms) && raw.gpaTerms.length > 0
    ? raw.gpaTerms.slice(0, 20).map((t, idx) => ({
        id: String(t?.id || makeId('term')).slice(0, 48),
        name: String(t?.name || `Term ${idx + 1}`).slice(0, 48),
        courses: Array.isArray(t?.courses)
          ? t.courses.slice(0, 24).map((c) => ({
              id: String(c?.id || makeId('course')).slice(0, 48),
              name: String(c?.name || '').slice(0, 60),
              credits: Math.max(0.25, Math.min(10, Number(c?.credits) || 1)),
              level: ['regular', 'honors', 'ap'].includes(c?.level) ? c.level : 'regular',
              grade: String(c?.grade || 'A').slice(0, 4)
            }))
          : []
      }))
    : def.gpaTerms;

  const finalCalc = {
    currentGrade: Number.isFinite(Number(raw.finalCalc?.currentGrade)) ? Number(raw.finalCalc.currentGrade) : 88.5,
    targetGrade: Number.isFinite(Number(raw.finalCalc?.targetGrade)) ? Number(raw.finalCalc.targetGrade) : 90,
    finalWeight: Math.max(1, Math.min(99, Number(raw.finalCalc?.finalWeight) || 20))
  };

  const essays = Array.isArray(raw.essays) && raw.essays.length > 0
    ? raw.essays.slice(0, 30).map((e) => ({
        id: String(e?.id || makeId('essay')).slice(0, 48),
        title: String(e?.title || 'Untitled Essay').slice(0, 96),
        wordGoal: Math.max(50, Math.min(25000, Math.round(Number(e?.wordGoal) || 800))),
        updatedAt: Number(e?.updatedAt) || Date.now(),
        sections: Array.isArray(e?.sections)
          ? e.sections.slice(0, 30).map((s) => ({
              id: String(s?.id || makeId('sec')).slice(0, 48),
              heading: String(s?.heading || 'Section').slice(0, 80),
              notes: String(s?.notes || '').slice(0, 1000),
              draft: String(s?.draft || '').slice(0, 25000)
            }))
          : [],
        citations: Array.isArray(e?.citations)
          ? e.citations.slice(0, 100).map((ci) => ({
              id: String(ci?.id || makeId('cit')).slice(0, 48),
              style: ['mla', 'apa', 'chicago'].includes(ci?.style) ? ci.style : 'mla',
              sourceType: ['website', 'book', 'journal', 'video'].includes(ci?.sourceType) ? ci.sourceType : 'website',
              fields: ci?.fields && typeof ci.fields === 'object' ? clone(ci.fields) : {}
            }))
          : []
      }))
    : def.essays;

  const paperModes = raw.paperModes && typeof raw.paperModes === 'object' && !Array.isArray(raw.paperModes)
    ? Object.fromEntries(Object.entries(raw.paperModes).slice(0, 20).map(([k, v]) => [k.slice(0, 32), Boolean(v)]))
    : {};

  return {
    version: 1,
    updatedAt: Number(raw.updatedAt) || Date.now(),
    flashcardDecks: decks,
    gpaTerms,
    finalCalc,
    essays,
    paperModes
  };
}

class StudyDataService {
  constructor() {
    this._data = null;
    this._listeners = new Set();
    this._cloudTimer = null;
    this._hydratedUid = null;
    this._authWired = false;
  }

  _ensureInit() {
    if (!this._data) {
      try {
        const saved = localStorage.getItem(LOCAL_KEY);
        this._data = saved ? normalizeStudyData(JSON.parse(saved)) : createDefaultStudyData();
      } catch {
        this._data = createDefaultStudyData();
      }
    }
    if (!this._authWired) {
      this._authWired = true;
      this._wireAuthSync();
    }
  }

  _getCurrentUid() {
    try {
      const uid = window.firebase?.auth?.()?.currentUser?.uid || window.AuthCore?.currentUser?.uid;
      return uid || null;
    } catch {
      return null;
    }
  }

  _wireAuthSync() {
    const hydrateIfSignedIn = () => {
      const uid = this._getCurrentUid();
      if (uid && uid !== this._hydratedUid) {
        this._hydrateFromCloud(uid);
      } else if (!uid) {
        this._hydratedUid = null;
      }
    };

    try {
      if (window.firebase?.auth) {
        window.firebase.auth().onAuthStateChanged((user) => {
          if (user?.uid) {
            if (user.uid !== this._hydratedUid) this._hydrateFromCloud(user.uid);
          } else {
            this._hydratedUid = null;
          }
        });
      }
    } catch {}

    Store.on('session:login', hydrateIfSignedIn);
    hydrateIfSignedIn();
  }

  async _hydrateFromCloud(uid) {
    if (!uid || !window.database) return;
    this._hydratedUid = uid;
    try {
      const snap = await window.database.ref(`users/${uid}/studyData`).once('value');
      const cloudVal = snap?.val?.();
      if (cloudVal && typeof cloudVal === 'object') {
        const normalized = normalizeStudyData(cloudVal);
        if ((normalized.updatedAt || 0) >= (this._data?.updatedAt || 0)) {
          this._data = normalized;
          this._saveLocalOnly();
          this._emit('cloud-hydrate');
        } else {
          this._scheduleCloudSave();
        }
      } else {
        // First time syncing for this account — push local state
        this._scheduleCloudSave();
      }
    } catch (err) {
      console.warn('[StudyDataService] Cloud hydration skipped (offline or rules):', err?.message || err);
    }
  }

  _saveLocalOnly() {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(this._data));
    } catch (err) {
      console.warn('[StudyDataService] localStorage save failed:', err);
    }
  }

  _scheduleCloudSave() {
    if (this._cloudTimer) clearTimeout(this._cloudTimer);
    this._cloudTimer = setTimeout(async () => {
      this._cloudTimer = null;
      const uid = this._getCurrentUid();
      if (!uid || !window.database) return;
      try {
        await window.database.ref(`users/${uid}/studyData`).set(this._data);
      } catch (err) {
        console.warn('[StudyDataService] Cloud save skipped:', err?.message || err);
      }
    }, SAVE_DEBOUNCE_MS);
  }

  _emit(reason = 'update') {
    const snapshot = this.getData();
    for (const fn of this._listeners) {
      try { fn(snapshot, reason); } catch {}
    }
  }

  subscribe(listener) {
    this._ensureInit();
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  getData() {
    this._ensureInit();
    return clone(this._data);
  }

  update(mutator, reason = 'update') {
    this._ensureInit();
    const draft = clone(this._data);
    mutator(draft);
    draft.updatedAt = Date.now();
    this._data = normalizeStudyData(draft);
    this._saveLocalOnly();
    this._scheduleCloudSave();
    this._emit(reason);
    return this.getData();
  }

  getPaperMode(appId) {
    this._ensureInit();
    return Boolean(this._data?.paperModes?.[appId]);
  }

  setPaperMode(appId, enabled) {
    return this.update((d) => {
      if (!d.paperModes) d.paperModes = {};
      d.paperModes[appId] = Boolean(enabled);
    }, 'paper-mode');
  }

  isCloudSynced() {
    return Boolean(this._getCurrentUid() && window.database);
  }

  makeId(prefix = 'id') {
    return makeId(prefix);
  }
}

const studyDataService = new StudyDataService();
export default studyDataService;
