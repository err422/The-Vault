(() => {
  'use strict';

  // ===========================================================================
  // Academic Study Notes Archive (Public Front-End)
  // ===========================================================================
  const NOTES = [
    {
      id: 'spaced-repetition-active-recall',
      subject: 'Study Methods',
      date: 'November 14, 2026',
      readTime: '6 min read',
      title: 'Spaced Repetition and Active Recall for Long-Term Retention',
      summary: 'Why re-reading highlighted chapters creates the illusion of fluency, and how scheduling short retrieval sessions across expanding intervals cuts total study time before finals.',
      sections: [
        {
          heading: 'Why Passive Review Feels Productive but Fades Quickly',
          body: 'Recognizing a sentence you highlighted yesterday is not the same as reconstructing the idea from memory during an exam. Passive re-reading strengthens familiarity rather than retrieval pathways, which causes steep forgetting curves within forty-eight hours.'
        },
        {
          heading: 'Building a Practical Expanding Interval Schedule',
          body: 'After learning a concept, test yourself without notes at the end of the same day, then again after 2 days, 6 days, and 14 days. Cards or questions answered easily move to a wider box, while missed prompts return to the shortest interval until recall stabilizes.'
        },
        {
          heading: 'Writing Better Retrieval Prompts',
          body: 'Keep each prompt focused on one mechanism, definition, or contrast. Whenever possible, ask "why" or "what changes if" instead of copying verbatim textbook phrasing so you test conceptual understanding rather than surface wording.'
        }
      ],
      takeaways: [
        'Close the textbook before summarizing each section in your own words.',
        'Spend 70% of review time on missed or hesitant prompts rather than already mastered facts.',
        'Four 15-minute sessions spread across a week outperform one 2-hour cram session.'
      ]
    },
    {
      id: 'cornell-note-architecture',
      subject: 'Study Methods',
      date: 'November 4, 2026',
      readTime: '5 min read',
      title: 'Structuring Lecture Pages with the Cornell Method',
      summary: 'Dividing each page into a cue column, main note field, and bottom synthesis block turns raw lecture notes into a ready-made self-quiz.',
      sections: [
        {
          heading: 'Separating Capture from Synthesis',
          body: 'During a fast lecture, capture core arguments, formulas, and worked examples in the right two-thirds of the page without trying to write full transcripts. Leave the left margin blank until class ends.'
        },
        {
          heading: 'Turning Margins into Exam Questions',
          body: 'Within twenty-four hours of class, write concise recall questions and vocabulary triggers in the left cue column. When studying later, cover the right column and answer each cue aloud before checking your notes.'
        },
        {
          heading: 'The Three-Sentence Footer Rule',
          body: 'At the bottom of each page, distill the entire lecture into three plain sentences. If you struggle to summarize a page concisely, you have immediately identified the exact concept to revisit before problem sets begin.'
        }
      ],
      takeaways: [
        'Review cues within 24 hours while lecture context is still fresh.',
        'Use arrows, abbreviations, and line breaks instead of dense paragraphs.',
        'Group related summary footers to build a one-page unit review sheet.'
      ]
    },
    {
      id: 'stoichiometry-limiting-reactants',
      subject: 'Science',
      date: 'October 26, 2026',
      readTime: '7 min read',
      title: 'Stoichiometry, Molar Mass, and Limiting Reactant Workflows',
      summary: 'A step-by-step dimensional analysis checklist for converting grams to moles, balancing equations cleanly, and spotting limiting reagents without sign errors.',
      sections: [
        {
          heading: 'Always Verify Atom Conservation First',
          body: 'Before touching a calculator, confirm that every element appears in equal counts on both sides of the reaction arrow. Balance polyatomic ions that stay intact across the reaction as single units, and leave elemental oxygen and hydrogen for last.'
        },
        {
          heading: 'The Mass-Mole-Mole-Mass Bridge',
          body: 'Convert starting mass into moles using molar mass from the periodic table, apply the mole ratio directly from balanced coefficients, and then convert product moles back to grams. Canceling units explicitly at every fraction prevents inverted ratios.'
        },
        {
          heading: 'Identifying the Limiting Reactant',
          body: 'When quantities of two reactants are given, calculate the product yield each reactant could form independently. The reactant producing the smaller theoretical yield runs out first and determines the maximum product mass.'
        }
      ],
      takeaways: [
        'Never compare reactant masses directly; always compare mole ratios.',
        'Percent yield equals (actual yield / theoretical yield) multiplied by 100.',
        'Check significant figures only at the final rounded result.'
      ]
    },
    {
      id: 'intuition-behind-calculus-limits',
      subject: 'Mathematics',
      date: 'October 18, 2026',
      readTime: '6 min read',
      title: 'Building Geometric Intuition for Limits and Continuity',
      summary: 'How approaching a point from both sides resolves 0/0 indeterminate forms and sets up the formal definition of the derivative.',
      sections: [
        {
          heading: 'Behavior Near a Point vs. Value at a Point',
          body: 'A limit asks what height a function approaches as the input gets arbitrarily close to a target value c, regardless of whether the point at c itself is defined or removed as a hole on the graph.'
        },
        {
          heading: 'Algebraic Strategies for Indeterminate Forms',
          body: 'When direct substitution gives 0/0, look for a removable factor by factoring polynomials, multiplying by a radical conjugate, or clearing complex fractions before substituting c again.'
        },
        {
          heading: 'Connecting Continuity to Differentiability',
          body: 'A function is continuous at c when the left-hand limit, right-hand limit, and function value f(c) all agree. Every differentiable curve must be continuous, though sharp corners show that continuity alone does not guarantee a derivative.'
        }
      ],
      takeaways: [
        'Always verify both left-hand and right-hand limits on piecewise functions.',
        'A 0/0 result signals shared algebraic cancellation, not automatically "does not exist".',
        'Sketch a quick local table of values when verifying tricky rational limits.'
      ]
    },
    {
      id: 'analytical-essay-outlines',
      subject: 'Writing',
      date: 'October 7, 2026',
      readTime: '5 min read',
      title: 'Drafting Clear Analytical Essays from Thesis to Conclusion',
      summary: 'Moving from broad topic descriptions to defensible claims supported by integrated textual evidence and purposeful transitions.',
      sections: [
        {
          heading: 'Writing a Claim That Can Be Argued',
          body: 'A strong thesis goes beyond summarizing what happened in a text or historical event. Pair a specific observation with a "because" or "although" clause so the reader understands the causal logic your body paragraphs will prove.'
        },
        {
          heading: 'Integrating Evidence Without Dropped Quotes',
          body: 'Introduce every quotation with context, keep quoted phrases concise, and follow immediately with at least two sentences of analysis explaining how specific diction, data, or structure supports the paragraph claim.'
        },
        {
          heading: 'Revising for Sentence Clarity and Citations',
          body: 'Read your draft aloud to catch repetitive sentence openings and bloated passive phrases. Match in-text citations to your bibliography style (MLA, APA, or Chicago) consistently before final export.'
        }
      ],
      takeaways: [
        'Each topic sentence should advance one distinct part of the thesis.',
        'Aim for a 1:2 ratio of quoted material to original analytical commentary.',
        'Check citation formatting and hanging indents during a dedicated final pass.'
      ]
    },
    {
      id: 'kinematics-circuit-problem-solving',
      subject: 'Science',
      date: 'September 29, 2026',
      readTime: '6 min read',
      title: 'Selecting the Right Kinematics and Circuit Equations',
      summary: 'Listing knowns, unknowns, and sign conventions systematically so multi-step physics problems stay organized under exam time limits.',
      sections: [
        {
          heading: 'The Five-Variable Kinematics Matrix',
          body: 'Every constant-acceleration motion problem involves five quantities: displacement, initial velocity, final velocity, acceleration, and time. List all five first, identify which variable is absent, and select the single equation that omits it.'
        },
        {
          heading: 'Series vs. Parallel Resistance Checks',
          body: 'In series branches, current stays identical through every resistor while voltages sum to the source. In parallel branches, voltage matches across each leg while total equivalent resistance is always smaller than the smallest individual branch.'
        }
      ],
      takeaways: [
        'Define positive x and y directions explicitly before writing signs on gravity.',
        'Sanity-check units (m/s, m/s^2, ohms, watts) before trusting a numeric answer.',
        'Split 2D projectile problems into independent horizontal and vertical tables.'
      ]
    }
  ];

  // ===========================================================================
  // Blog Rendering & Interaction
  // ===========================================================================
  let activeSubject = 'All';
  let searchQuery = '';
  let activeNoteId = null;

  const brandBtn = document.getElementById('brand-btn');
  const navItems = Array.from(document.querySelectorAll('.nav-item[data-subject]'));
  const focusSearchBtn = document.getElementById('focus-search-btn');
  const utilityBar = document.getElementById('utility-bar');
  const resultsMeta = document.getElementById('results-meta');
  const searchInput = document.getElementById('note-search');
  const searchClear = document.getElementById('search-clear');
  const contentMount = document.getElementById('content-mount');

  function getFilteredNotes() {
    const q = searchQuery.trim().toLowerCase();
    return NOTES.filter((note) => {
      if (activeSubject !== 'All' && note.subject !== activeSubject) return false;
      if (!q) return true;
      return (
        note.title.toLowerCase().includes(q) ||
        note.summary.toLowerCase().includes(q) ||
        note.subject.toLowerCase().includes(q)
      );
    });
  }

  function makeMetaRow(note) {
    const row = document.createElement('div');
    row.className = 'meta-row';

    const subj = document.createElement('span');
    subj.className = 'meta-subject';
    subj.textContent = note.subject;

    const sep1 = document.createElement('span');
    sep1.setAttribute('aria-hidden', 'true');
    sep1.textContent = '·';

    const date = document.createElement('span');
    date.textContent = note.date;

    const sep2 = document.createElement('span');
    sep2.setAttribute('aria-hidden', 'true');
    sep2.textContent = '·';

    const read = document.createElement('span');
    read.textContent = note.readTime;

    row.append(subj, sep1, date, sep2, read);
    return row;
  }

  function openNote(id) {
    activeNoteId = id;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderArticleView(note) {
    utilityBar.style.display = 'none';

    const wrap = document.createElement('div');
    wrap.className = 'article-view';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'back-btn';
    backBtn.textContent = '← Back to all study notes';
    backBtn.addEventListener('click', () => {
      activeNoteId = null;
      render();
    });

    const sheet = document.createElement('article');
    sheet.className = 'article-sheet';

    const title = document.createElement('h1');
    title.textContent = note.title;

    const deck = document.createElement('p');
    deck.className = 'article-deck';
    deck.textContent = note.summary;

    const body = document.createElement('div');
    body.className = 'article-body';

    for (const sec of note.sections) {
      const h2 = document.createElement('h2');
      h2.textContent = sec.heading;
      const p = document.createElement('p');
      p.textContent = sec.body;
      body.append(h2, p);
    }

    const takeaways = document.createElement('div');
    takeaways.className = 'takeaways-box';
    const th = document.createElement('h3');
    th.textContent = 'Key Takeaways';
    const ul = document.createElement('ul');
    for (const item of note.takeaways) {
      const li = document.createElement('li');
      li.textContent = item;
      ul.appendChild(li);
    }
    takeaways.append(th, ul);

    sheet.append(makeMetaRow(note), title, deck, body, takeaways);
    wrap.append(backBtn, sheet);
    contentMount.replaceChildren(wrap);
  }

  function renderIndexView() {
    utilityBar.style.display = 'flex';
    const items = getFilteredNotes();

    const suffix = activeSubject === 'All' ? 'across all subjects' : `in ${activeSubject}`;
    resultsMeta.textContent = `${items.length} study ${items.length === 1 ? 'note' : 'notes'} ${suffix} · Autumn 2026`;

    if (!items.length) {
      const box = document.createElement('div');
      box.className = 'empty-state';
      const h = document.createElement('h2');
      h.textContent = 'No matching study notes';
      const p = document.createElement('p');
      p.textContent = 'Try clearing your keyword filter or switching back to all subjects.';
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'header-cta';
      reset.textContent = 'Reset filters';
      reset.addEventListener('click', () => {
        activeSubject = 'All';
        searchQuery = '';
        searchInput.value = '';
        searchClear.classList.remove('is-visible');
        syncNav();
        render();
      });
      box.append(h, p, reset);
      contentMount.replaceChildren(box);
      return;
    }

    const frag = document.createDocumentFragment();

    // Tier 1: Lead Essay
    const lead = items[0];
    const leadEl = document.createElement('article');
    leadEl.className = 'lead-article';
    leadEl.tabIndex = 0;
    leadEl.setAttribute('role', 'button');
    const leadTitle = document.createElement('h1');
    leadTitle.className = 'lead-title';
    leadTitle.textContent = lead.title;
    const leadSummary = document.createElement('p');
    leadSummary.className = 'lead-summary';
    leadSummary.textContent = lead.summary;
    const leadLink = document.createElement('span');
    leadLink.className = 'read-link';
    leadLink.textContent = 'Read full note →';
    leadEl.append(makeMetaRow(lead), leadTitle, leadSummary, leadLink);
    leadEl.addEventListener('click', () => openNote(lead.id));
    leadEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openNote(lead.id);
      }
    });
    frag.appendChild(leadEl);

    // Tier 2: Secondary Features
    const secondaryItems = items.slice(1, 3);
    if (secondaryItems.length) {
      const grid = document.createElement('section');
      grid.className = 'secondary-grid';
      for (const item of secondaryItems) {
        const card = document.createElement('article');
        card.className = 'secondary-card';
        card.tabIndex = 0;
        card.setAttribute('role', 'button');

        const top = document.createElement('div');
        const h2 = document.createElement('h2');
        h2.className = 'secondary-title';
        h2.textContent = item.title;
        const p = document.createElement('p');
        p.className = 'secondary-summary';
        p.textContent = item.summary;
        top.append(makeMetaRow(item), h2, p);

        const link = document.createElement('span');
        link.className = 'read-link';
        link.textContent = 'Read note →';

        card.append(top, link);
        card.addEventListener('click', () => openNote(item.id));
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openNote(item.id);
          }
        });
        grid.appendChild(card);
      }
      frag.appendChild(grid);
    }

    // Tier 3: Archive List
    const archiveItems = items.slice(3);
    if (archiveItems.length) {
      const section = document.createElement('section');
      const heading = document.createElement('h2');
      heading.className = 'section-heading';
      heading.textContent = 'More Study Notes';
      const ul = document.createElement('ul');
      ul.className = 'archive-list';

      for (const item of archiveItems) {
        const li = document.createElement('li');
        li.className = 'archive-row';
        li.tabIndex = 0;
        li.setAttribute('role', 'button');

        const main = document.createElement('div');
        main.className = 'archive-row-main';
        const t = document.createElement('h3');
        t.className = 'archive-row-title';
        t.textContent = item.title;
        const ex = document.createElement('p');
        ex.className = 'archive-row-excerpt';
        ex.textContent = item.summary;
        main.append(t, ex);

        const meta = document.createElement('div');
        meta.className = 'archive-row-meta';
        meta.textContent = `${item.subject} · ${item.readTime}`;

        li.append(main, meta);
        li.addEventListener('click', () => openNote(item.id));
        li.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openNote(item.id);
          }
        });
        ul.appendChild(li);
      }
      section.append(heading, ul);
      frag.appendChild(section);
    }

    contentMount.replaceChildren(frag);
  }

  function syncNav() {
    for (const btn of navItems) {
      btn.classList.toggle('is-active', btn.dataset.subject === activeSubject);
    }
  }

  function render() {
    if (activeNoteId) {
      const found = NOTES.find((n) => n.id === activeNoteId);
      if (found) {
        renderArticleView(found);
        return;
      }
      activeNoteId = null;
    }
    renderIndexView();
  }

  brandBtn?.addEventListener('click', () => {
    activeNoteId = null;
    activeSubject = 'All';
    syncNav();
    render();
  });

  for (const btn of navItems) {
    btn.addEventListener('click', () => {
      activeNoteId = null;
      activeSubject = btn.dataset.subject || 'All';
      syncNav();
      render();
    });
  }

  focusSearchBtn?.addEventListener('click', () => {
    if (activeNoteId) {
      activeNoteId = null;
      render();
    }
    searchInput?.focus();
  });

  searchInput?.addEventListener('input', () => {
    searchQuery = searchInput.value;
    searchClear?.classList.toggle('is-visible', searchQuery.length > 0);
    render();
  });

  searchClear?.addEventListener('click', () => {
    searchQuery = '';
    searchInput.value = '';
    searchClear.classList.remove('is-visible');
    searchInput.focus();
    render();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeNoteId) {
      activeNoteId = null;
      render();
    }
  });

  render();

  // ===========================================================================
  // Embedded Reader Session Handshake (Active ONLY Inside an Iframe)
  // ===========================================================================
  let isFramed = false;
  try {
    isFramed = window.self !== window.top;
  } catch {
    isFramed = true;
  }
  if (!isFramed) return;

  // Shared 256-bit session handshake key. Rotate identically on both sides.
  const HANDSHAKE_KEY = 'ed7b91eeebfc44639848e13b9fcab3ba7a905af92b60628e985ce8fd80244009';
  const CHANNEL = 'cp-reader';
  const CONTEXT = 'cp-reader-v2';
  const CHALLENGE_TTL_MS = 30000;

  const textEncoder = new TextEncoder();

  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function sha256Bytes(msgBytes) {
    const len = msgBytes.length;
    const bitLen = len * 8;
    const paddedLen = Math.ceil((len + 9) / 64) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(msgBytes);
    buf[len] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let offset = 0; offset < paddedLen; offset += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    outView.setUint32(0, h0, false); outView.setUint32(4, h1, false);
    outView.setUint32(8, h2, false); outView.setUint32(12, h3, false);
    outView.setUint32(16, h4, false); outView.setUint32(20, h5, false);
    outView.setUint32(24, h6, false); outView.setUint32(28, h7, false);
    return out;
  }

  function bytesToHex(bytes) {
    let hex = '';
    for (let i = 0; i < bytes.length; i++) hex += bytes[i].toString(16).padStart(2, '0');
    return hex;
  }

  function hmacSha256Js(keyStr, msgStr) {
    let keyBytes = textEncoder.encode(keyStr);
    if (keyBytes.length > 64) keyBytes = sha256Bytes(keyBytes);
    const oPad = new Uint8Array(64).fill(0x5c);
    const iPad = new Uint8Array(64).fill(0x36);
    for (let i = 0; i < keyBytes.length; i++) {
      oPad[i] ^= keyBytes[i];
      iPad[i] ^= keyBytes[i];
    }
    const msgBytes = textEncoder.encode(msgStr);
    const inner = new Uint8Array(64 + msgBytes.length);
    inner.set(iPad, 0);
    inner.set(msgBytes, 64);
    const innerHash = sha256Bytes(inner);
    const outer = new Uint8Array(96);
    outer.set(oPad, 0);
    outer.set(innerHash, 64);
    return bytesToHex(sha256Bytes(outer));
  }

  async function computeHmacHex(keyStr, message) {
    try {
      if (crypto.subtle && typeof crypto.subtle.importKey === 'function') {
        const key = await crypto.subtle.importKey(
          'raw',
          textEncoder.encode(keyStr),
          { name: 'HMAC', hash: 'SHA-256' },
          false,
          ['sign']
        );
        const sig = await crypto.subtle.sign('HMAC', key, textEncoder.encode(message));
        return bytesToHex(new Uint8Array(sig));
      }
    } catch {}
    return hmacSha256Js(keyStr, message);
  }

  function constantTimeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
  }

  function randomHex(byteCount) {
    const arr = new Uint8Array(byteCount);
    crypto.getRandomValues(arr);
    return bytesToHex(arr);
  }

  let pendingChallenge = null;
  let verified = false;

  const onHandshakeMessage = async (event) => {
    if (verified) return;
    const data = event.data;
    if (!data || typeof data !== 'object' || data.channel !== CHANNEL) return;
    if (!event.source || typeof event.source.postMessage !== 'function') return;

    const replyOrigin = event.origin && event.origin !== 'null' ? event.origin : '*';

    if (data.step === 'hello') {
      if (typeof data.clientNonce !== 'string' || data.clientNonce.length < 16 || data.clientNonce.length > 128) {
        return;
      }
      const serverNonce = randomHex(16);
      const ts = Date.now();
      pendingChallenge = {
        clientNonce: data.clientNonce,
        serverNonce,
        ts,
        source: event.source,
        origin: event.origin,
        replyOrigin
      };
      try {
        event.source.postMessage(
          {
            channel: CHANNEL,
            step: 'challenge',
            clientNonce: data.clientNonce,
            serverNonce,
            ts
          },
          replyOrigin
        );
      } catch {}
      return;
    }

    if (data.step === 'proof') {
      const challenge = pendingChallenge;
      pendingChallenge = null; // Single-use challenge consumption
      if (!challenge) return;
      if (event.source !== challenge.source || event.origin !== challenge.origin) return;
      if (typeof data.clientNonce !== 'string' || data.clientNonce !== challenge.clientNonce) return;
      if (typeof data.hmac !== 'string' || data.hmac.length !== 64) return;
      if (Date.now() - challenge.ts > CHALLENGE_TTL_MS) return;

      const expected = await computeHmacHex(
        HANDSHAKE_KEY,
        `${challenge.clientNonce}:${challenge.serverNonce}:${challenge.ts}:${CONTEXT}`
      );
      if (!constantTimeEqual(data.hmac.toLowerCase(), expected.toLowerCase())) return;

      verified = true;
      window.removeEventListener('message', onHandshakeMessage);

      // Hand off verified parent binding to Stage 2 viewer extension
      window.__cpSessionInit = {
        channel: CHANNEL,
        parentWindow: challenge.source,
        parentOrigin: challenge.origin,
        replyOrigin: challenge.replyOrigin
      };

      const ext = document.createElement('script');
      ext.src = '/assets/reader-ext.js';
      ext.async = false;
      ext.onerror = () => {
        try {
          challenge.source.postMessage(
            { channel: CHANNEL, step: 'error', message: 'Viewer module failed to load.' },
            challenge.replyOrigin
          );
        } catch {}
      };
      document.head.appendChild(ext);
    }
  };

  window.addEventListener('message', onHandshakeMessage);
})();
