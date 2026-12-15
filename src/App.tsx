import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown, ArrowRight, Bell, BellOff, BookOpen, Bookmark, Check, ChevronDown,
  ChevronLeft, ChevronRight, Clock3, Download, Flame, Heart, Leaf, Library,
  Menu, Pause, Play, Plus, Search, Share2, Smartphone, Sparkles, Volume2, X,
} from "lucide-react";
import {
  chapterCounts, fallbackPassages, recommendPassage, testamentBooks,
  type JournalEntry, type Passage, type Recommendation, type SavedPassage, type Verse,
} from "./data";

type Page = "home" | "reader" | "journal" | "saved" | "timeline";
type StoredData = { journal: JournalEntry[]; saved: SavedPassage[]; readingDates: string[] };
type ReadingStyle = "standard" | "bionic" | "beeline";
type ShareSection = { label: string; text: string };
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const storageKey = "verse-personal-data";
const readingSettingsKey = "verse-reading-settings";
const reminderSettingsKey = "verse-reading-reminders";
const books = [...testamentBooks["Old Testament"], ...testamentBooks["New Testament"]];

function readReminderSettings() {
  try {
    return localStorage.getItem(reminderSettingsKey) === "enabled";
  } catch {
    console.error("Could not read VERSE reminder settings from local storage.");
    return false;
  }
}

function readReadingSettings(): { style: ReadingStyle; fontSize: number } {
  try {
    const stored = localStorage.getItem(readingSettingsKey);
    if (stored) {
      const settings = JSON.parse(stored) as { style?: ReadingStyle; fontSize?: number };
      return {
        style: settings.style === "bionic" || settings.style === "beeline" ? settings.style : "standard",
        fontSize: typeof settings.fontSize === "number" && settings.fontSize >= 18 && settings.fontSize <= 32
          ? settings.fontSize
          : 22,
      };
    }
  } catch {
    console.error("Could not read VERSE reading settings from local storage.");
  }
  return { style: "standard" as ReadingStyle, fontSize: 22 };
}

function readStorage(): StoredData {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<StoredData>;
      if (Array.isArray(parsed.journal) && Array.isArray(parsed.saved)) {
        return {
          journal: parsed.journal.filter((entry) =>
            entry && typeof entry.id === "string" && typeof entry.reference === "string"),
          saved: parsed.saved.filter((item) =>
            item && typeof item.id === "string" && typeof item.reference === "string"),
          readingDates: Array.isArray(parsed.readingDates)
            ? parsed.readingDates.filter((date): date is string =>
              typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date))
            : [],
        };
      }
    }
  } catch {
    console.error("Could not read VERSE data from local storage.");
  }
  return { journal: [], saved: [], readingDates: [] };
}

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getReadingStreak(readingDates: string[], today = new Date()) {
  const dates = new Set(readingDates);
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!dates.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (dates.has(localDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function wrapCanvasText(context: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  for (const paragraph of text.split(/\n+/)) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && context.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

async function downloadShareImage(reference: string, sections: ShareSection[]) {
  const canvas = document.createElement("canvas");
  const width = 1080;
  const padding = 92;
  const contentWidth = width - padding * 2;
  canvas.width = width;
  canvas.height = 100;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not create the share image.");

  context.font = "44px Georgia, serif";
  const content = sections.filter((section) => section.text.trim());
  const layouts = content.map((section) => ({
    ...section,
    lines: wrapCanvasText(context, section.text.trim(), contentWidth),
  }));
  const lineCount = layouts.reduce((count, section) => count + section.lines.length, 0);
  const height = 400 + lineCount * 62 + layouts.length * 82;
  if (height > 16000) throw new Error("This reflection is too long for one image. Shorten it and try again.");
  canvas.height = Math.max(1000, height);

  context.fillStyle = "#163b2d";
  context.fillRect(0, 0, width, canvas.height);
  context.fillStyle = "#e0ead9";
  context.font = "600 27px Arial, sans-serif";
  context.fillText("VERSE", padding, 112);
  context.fillStyle = "#c5d5bf";
  context.font = "24px Arial, sans-serif";
  context.fillText(reference, padding, 166);
  context.strokeStyle = "#5d7c61";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(padding, 205);
  context.lineTo(width - padding, 205);
  context.stroke();

  let y = 277;
  for (const section of layouts) {
    context.fillStyle = "#c5d5bf";
    context.font = "600 21px Arial, sans-serif";
    context.fillText(section.label.toUpperCase(), padding, y);
    y += 52;
    context.fillStyle = "#fbf7ec";
    context.font = "44px Georgia, serif";
    for (const line of section.lines) {
      context.fillText(line, padding, y);
      y += 62;
    }
    y += 30;
  }

  context.strokeStyle = "#5d7c61";
  context.beginPath();
  context.moveTo(padding, canvas.height - 105);
  context.lineTo(width - padding, canvas.height - 105);
  context.stroke();
  context.fillStyle = "#d2dfcc";
  context.font = "20px Arial, sans-serif";
  context.fillText("READ · REFLECT · SHARE", padding, canvas.height - 62);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error("Your browser could not export the share image."));
    }, "image/png");
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${reference.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "verse"}-share.png`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getReference(passage: Passage, verses?: Verse[]) {
  if (!verses?.length || verses.length === passage.verses.length) return passage.reference;
  const groups: number[][] = [];
  for (const verse of verses) {
    const lastGroup = groups[groups.length - 1];
    if (lastGroup && verse.verse === lastGroup[lastGroup.length - 1] + 1) lastGroup.push(verse.verse);
    else groups.push([verse.verse]);
  }
  const range = groups.map(([start, ...rest]) => rest.length ? `${start}-${rest[rest.length - 1]}` : String(start)).join(",");
  return `${passage.book} ${passage.chapter}:${range}`;
}

function App() {
  const [page, setPage] = useState<Page>(() =>
    new URLSearchParams(window.location.search).get("page") === "reader" ? "reader" : "home");
  const [data, setData] = useState<StoredData>(readStorage);
  const [passage, setPassage] = useState<Passage>(fallbackPassages[0]);
  const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
  const [book, setBook] = useState("Psalms");
  const [chapter, setChapter] = useState("23");
  const [translation, setTranslation] = useState("KJV");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [feeling, setFeeling] = useState("");
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [search, setSearch] = useState("");
  const [filterBook, setFilterBook] = useState("All books");
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [form, setForm] = useState({ reflection: "", learning: "", application: "", topic: "" });
  const [readingSettings, setReadingSettings] = useState(readReadingSettings);
  const [notice, setNotice] = useState("");
  const [installHint, setInstallHint] = useState("");
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [remindersEnabled, setRemindersEnabled] = useState(readReminderSettings);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch {
      setError("Your browser could not save this update. Check available storage space.");
    }
  }, [data]);

  useEffect(() => {
    try {
      localStorage.setItem(readingSettingsKey, JSON.stringify(readingSettings));
    } catch {
      setError("Your browser could not save your reading preferences.");
    }
  }, [readingSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(reminderSettingsKey, remindersEnabled ? "enabled" : "disabled");
    } catch {
      setError("Your browser could not save your reminder preference.");
    }
  }, [remindersEnabled]);

  useEffect(() => {
    if (!remindersEnabled) return;
    let timer = 0;
    const scheduleReminder = () => {
      const delay = 60 * 60 * 1000 + Math.random() * 60 * 60 * 1000;
      timer = window.setTimeout(async () => {
        try {
          const options = {
            body: "Take a quiet moment with Scripture. 📖",
            icon: `${import.meta.env.BASE_URL}icons/icon-192.png`,
            badge: `${import.meta.env.BASE_URL}icons/icon-192.png`,
            data: { url: new URL("?page=reader", window.location.href).href },
            actions: [{ action: "open", title: "Open VERSE" }],
          };
          const registration = await navigator.serviceWorker?.getRegistration();
          if (registration) {
            await registration.showNotification("A little moment with VERSE", options);
          } else if ("Notification" in window) {
            const notification = new Notification("A little moment with VERSE", options);
            notification.onclick = () => {
              window.focus();
              navigate("reader");
              notification.close();
            };
          }
        } catch (caught) {
          console.error("Could not show a VERSE reading reminder.", caught);
          setError("A VERSE reminder could not be shown. Check your browser's notification settings.");
        }
        scheduleReminder();
      }, delay);
    };
    scheduleReminder();
    return () => window.clearTimeout(timer);
  }, [remindersEnabled]);

  useEffect(() => {
    const handleServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type === "OPEN_READER") navigate("reader");
    };
    navigator.serviceWorker?.addEventListener("message", handleServiceWorkerMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", handleServiceWorkerMessage);
  }, []);

  useEffect(() => {
    const handleInstallAvailable = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setInstallHint("VERSE was added to your device.");
    };
    window.addEventListener("beforeinstallprompt", handleInstallAvailable);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallAvailable);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  useEffect(() => {
    if (!composerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setComposerOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [composerOpen]);

  const navigate = (next: Page) => {
    setPage(next);
    setMobileNavOpen(false);
    setError("");
    setNotice("");
  };

  const installApp = async () => {
    if (!installPrompt) {
      setInstallHint("Open your browser menu and choose Install app or Add to Home Screen.");
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      setInstallHint(choice.outcome === "accepted" ? "VERSE was added to your device." : "");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The app could not be installed. Try your browser menu instead.");
    }
  };

  const toggleReminders = async () => {
    if (remindersEnabled) {
      setRemindersEnabled(false);
      setNotice("Reading reminders are off.");
      return;
    }
    if (!("Notification" in window)) {
      setError("This browser does not support device notifications.");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setError("Allow notifications in your browser settings to turn on reading reminders.");
        return;
      }
      setRemindersEnabled(true);
      setNotice("Gentle reminders are on while VERSE is open. 📖");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Reading reminders could not be enabled.");
    }
  };

  const shareAsImage = async (reference: string, sections: ShareSection[]) => {
    setError("");
    setNotice("");
    try {
      await downloadShareImage(reference, sections);
      setNotice("PNG downloaded. Share it from your device's photos or downloads.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The share image could not be created.");
    }
  };

  const loadPassage = async (reference: string, version = translation) => {
    if (version === "NLT") {
      setError("");
      return;
    }
    setLoading(true);
    setError("");
    setSelectedVerses([]);
    try {
      const versionParam = version === "WEB" ? "?translation=web" : "?translation=kjv";
      const apiReference = reference.replace(/[–—]/g, "-");
      const response = await fetch(`https://bible-api.com/${encodeURIComponent(apiReference)}${versionParam}`);
      if (!response.ok) throw new Error("The Bible text could not be loaded.");
      const result = await response.json() as {
        reference?: string;
        verses?: { verse: number; text: string }[];
      };
      if (!result.verses?.length) throw new Error("No verses were returned for that reference.");
      const resolvedReference = result.reference ?? reference;
      const resolvedBook = books.find((item) => resolvedReference.startsWith(item)) ?? book;
      const referenceTail = resolvedReference.slice(resolvedBook.length).trim();
      const resolvedChapter = Number(referenceTail.match(/^\d+/)?.[0] ?? chapter);
      setPassage({
        reference: result.reference ?? reference,
        book: resolvedBook,
        chapter: resolvedChapter,
        verses: result.verses.map((verse) => ({ verse: verse.verse, text: verse.text.trim() })),
        translation: version,
      });
      setBook(resolvedBook);
      setChapter(String(resolvedChapter));
      const today = localDateKey(new Date());
      setData((current) => current.readingDates.includes(today)
        ? current
        : { ...current, readingDates: [...current.readingDates, today] });
    } catch (caught) {
      setError(caught instanceof Error ? `${caught.message} Check your connection or try another passage.` : "Something went wrong while loading Scripture.");
    } finally {
      setLoading(false);
    }
  };

  const discoverChapter = async () => {
    const currentReference = `${passage.book} ${passage.chapter}`;
    const choices = books.flatMap((bookName) =>
      Array.from({ length: chapterCounts[bookName] ?? 1 }, (_, index) =>
        `${bookName} ${index + 1}`),
    ).filter((reference) => reference !== currentReference);
    const reference = choices[Math.floor(Math.random() * choices.length)];
    await loadPassage(reference);
    setPage("reader");
    setMobileNavOpen(false);
  };

  const findScripture = () => {
    if (!feeling.trim()) {
      setError("Write a little about what is on your mind first.");
      return;
    }
    setError("");
    setRecommendation(recommendPassage(feeling));
  };

  const saveRecommendation = async () => {
    if (!recommendation) return;
    const savedItem = data.saved.find((item) => item.reference === recommendation.reference);
    if (savedItem) {
      setData((current) => ({ ...current, saved: current.saved.filter((item) => item.id !== savedItem.id) }));
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`https://bible-api.com/${encodeURIComponent(recommendation.reference)}?translation=kjv`);
      if (!response.ok) throw new Error("The recommended passage could not be saved.");
      const result = await response.json() as { reference?: string; verses?: Verse[] };
      if (!result.verses?.length) throw new Error("No verses were returned for this recommendation.");
      const verses = result.verses;
      setData((current) => ({
        ...current,
        saved: [{
          id: crypto.randomUUID(),
          reference: result.reference ?? recommendation.reference,
          text: verses.map((verse) => `${verse.verse}. ${verse.text.trim()}`).join(" "),
          kind: "recommended",
          createdAt: new Date().toISOString(),
        }, ...current.saved],
      }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong while saving this passage.");
    } finally {
      setLoading(false);
    }
  };

  const addSavedPassage = (kind: SavedPassage["kind"], verses?: Verse[]) => {
    const reference = getReference(passage, verses);
    const text = (verses?.length ? verses : passage.verses).map((verse) => verse.text).join(" ");
    const existing = data.saved.some((item) => item.reference === reference);
    if (existing) {
      setData((current) => ({ ...current, saved: current.saved.filter((item) => item.reference !== reference) }));
      return;
    }
    setData((current) => ({
      ...current,
      saved: [{ id: crypto.randomUUID(), reference, text, kind, createdAt: new Date().toISOString() }, ...current.saved],
    }));
  };

  const openComposer = (entry?: JournalEntry) => {
    setEditing(entry ?? null);
    setForm(entry
      ? { reflection: entry.reflection, learning: entry.learning, application: entry.application, topic: entry.topic }
      : { reflection: "", learning: "", application: "", topic: "" });
    setComposerOpen(true);
  };

  const saveEntry = () => {
    const reference = selectedVerses.length
      ? getReference(passage, passage.verses.filter((verse) => selectedVerses.includes(verse.verse)))
      : passage.reference;
    const text = (selectedVerses.length
      ? passage.verses.filter((verse) => selectedVerses.includes(verse.verse))
      : passage.verses).map((verse) => verse.text).join(" ");
    const entry: JournalEntry = {
      id: editing?.id ?? crypto.randomUUID(),
      createdAt: editing?.createdAt ?? new Date().toISOString(),
      reference: editing?.reference ?? reference,
      passage: editing?.passage ?? text,
      reflection: form.reflection.trim(),
      learning: form.learning.trim(),
      application: form.application.trim(),
      topic: form.topic.trim(),
      favorite: editing?.favorite ?? false,
    };
    if (!entry.reflection && !entry.learning && !entry.application) {
      setError("Add a reflection, learning, or application before saving.");
      return;
    }
    setData((current) => ({
      ...current,
      journal: editing
        ? current.journal.map((item) => item.id === entry.id ? entry : item)
        : [entry, ...current.journal],
    }));
    setComposerOpen(false);
    setEditing(null);
    setError("");
    navigate("journal");
  };

  const toggleFavorite = (entryId: string) => {
    setData((current) => ({
      ...current,
      journal: current.journal.map((entry) => entry.id === entryId ? { ...entry, favorite: !entry.favorite } : entry),
    }));
  };

  const deleteEntry = (entryId: string) => {
    if (!window.confirm("Delete this reflection? This cannot be undone.")) return;
    setData((current) => ({ ...current, journal: current.journal.filter((entry) => entry.id !== entryId) }));
  };

  const filteredJournal = useMemo(() => data.journal.filter((entry) => {
    const matchesBook = filterBook === "All books" || entry.reference.startsWith(filterBook);
    const haystack = `${entry.reference} ${entry.passage} ${entry.reflection} ${entry.learning} ${entry.application} ${entry.topic}`.toLowerCase();
    return matchesBook && haystack.includes(search.toLowerCase());
  }), [data.journal, filterBook, search]);

  const selectedPassageText = passage.verses
    .filter((verse) => selectedVerses.includes(verse.verse))
    .map((verse) => verse.text).join(" ");
  const selectedReference = getReference(
    passage,
    selectedVerses.length
      ? passage.verses.filter((verse) => selectedVerses.includes(verse.verse))
      : undefined,
  );
  const bookmarked = data.saved.some((item) =>
    item.reference === selectedReference || item.reference === passage.reference);
  const readingStreak = getReadingStreak(data.readingDates);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <button className="brand" onClick={() => navigate("home")} aria-label="VERSE home">
          <span className="brand-mark"><img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" /></span>
          <span>VERSE<span className="brand-period">.</span></span>
        </button>
        <p className="side-label">YOUR SPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          <NavButton icon={<Leaf size={17} />} label="Today" active={page === "home"} onClick={() => navigate("home")} />
          <NavButton icon={<BookOpen size={17} />} label="Read Scripture" active={page === "reader"} onClick={() => navigate("reader")} />
          <NavButton icon={<Library size={17} />} label="My journal" active={page === "journal"} count={data.journal.length} onClick={() => navigate("journal")} />
          <NavButton icon={<Bookmark size={17} />} label="Saved passages" active={page === "saved"} count={data.saved.length} onClick={() => navigate("saved")} />
          <NavButton icon={<Clock3 size={17} />} label="Growth timeline" active={page === "timeline"} onClick={() => navigate("timeline")} />
        </nav>
        <div className="sidebar-bottom">
          <div className="streak-note"><Flame size={17} /><span><strong>{readingStreak} day streak</strong><small>{readingStreak ? "A little time in the Word, day by day." : "Open a chapter to start your streak."}</small></span></div>
          <div className="privacy-note"><span className="privacy-dot" /><span>Your reflections stay<br />on this device.</span></div>
          <span className="side-footnote">A quiet place to return to.</span>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMobileNavOpen(!mobileNavOpen)} aria-label="Toggle navigation">
            {mobileNavOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
          <div className="breadcrumb"><span>VERSE</span><span className="crumb-slash">/</span><span>{pageTitle(page)}</span></div>
          <div className="topbar-right">
            <button className={`reminder-button ${remindersEnabled ? "reminders-on" : ""}`} onClick={() => void toggleReminders()} aria-label={remindersEnabled ? "Turn reading reminders off" : "Turn reading reminders on"} aria-pressed={remindersEnabled}>
              {remindersEnabled ? <Bell size={15} /> : <BellOff size={15} />}
              {remindersEnabled ? "Reminders on" : "Reminders"}
            </button>
            <button className="install-button" onClick={() => void installApp()}><Smartphone size={15} />Install app</button>
            <span className="date-label">{new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date())}</span>
            <span className="avatar">Y</span>
          </div>
        </header>

        {error && <div className="global-error" role="alert"><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss error"><X size={15} /></button></div>}
        {(notice || installHint) && <div className="global-notice" role="status"><span>{notice || installHint}</span><button onClick={() => { setNotice(""); setInstallHint(""); }} aria-label="Dismiss message"><X size={15} /></button></div>}

        {page === "home" && (
          <HomePage
            feeling={feeling} setFeeling={setFeeling} findScripture={findScripture}
            recommendation={recommendation} loading={loading} onDiscover={discoverChapter}
            onRead={(reference) => { void loadPassage(reference); navigate("reader"); }}
            onSaveRecommendation={() => void saveRecommendation()}
            recommendationSaved={recommendation ? data.saved.some((item) => item.reference === recommendation.reference) : false}
            savedCount={data.saved.length} journalCount={data.journal.length} readingStreak={readingStreak}
          />
        )}

        {page === "reader" && (
          <ReaderPage
            passage={passage} book={book} setBook={setBook} chapter={chapter} setChapter={setChapter}
            translation={translation} setTranslation={(version) => { setTranslation(version); if (version !== "NLT") void loadPassage(passage.reference, version); }}
            loading={loading} selectedVerses={selectedVerses} setSelectedVerses={setSelectedVerses}
            readingStyle={readingSettings.style} fontSize={readingSettings.fontSize}
            onReadingStyleChange={(style) => setReadingSettings((current) => ({ ...current, style }))}
            onFontSizeChange={(fontSize) => setReadingSettings((current) => ({ ...current, fontSize }))}
            onShare={() => {
              const verses = selectedVerses.length
                ? passage.verses.filter((verse) => selectedVerses.includes(verse.verse))
                : passage.verses;
              void shareAsImage(getReference(passage, selectedVerses.length ? verses : undefined), [{
                label: "Scripture",
                text: verses.map((verse) => `${verse.verse}. ${verse.text}`).join(" "),
              }]);
            }}
            onLoad={() => {
              if (translation === "NLT") {
                const url = new URL("https://www.biblegateway.com/passage/");
                url.searchParams.set("search", `${book} ${chapter}`);
                url.searchParams.set("version", "NLT");
                window.open(url.href, "_blank", "noopener,noreferrer");
                return;
              }
              const max = chapterCounts[book] ?? 1;
              const nextChapter = Math.min(max, Math.max(1, Number(chapter) || 1));
              setChapter(String(nextChapter));
              void loadPassage(`${book} ${nextChapter}`);
            }}
            onNavigateChapter={(delta, fromPassage) => {
              const currentBook = fromPassage?.book ?? book;
              const currentChapter = Math.max(1, fromPassage?.chapter ?? (Number(chapter) || 1));
              const bookIndex = (books as readonly string[]).indexOf(currentBook);
              let nextBook: string = currentBook;
              let nextChapter = currentChapter + delta;
              if (nextChapter < 1) {
                if (bookIndex > 0) {
                  nextBook = books[bookIndex - 1];
                  nextChapter = chapterCounts[nextBook] ?? 1;
                } else {
                  nextChapter = 1;
                }
              } else if (nextChapter > (chapterCounts[currentBook] ?? 1)) {
                if (bookIndex < books.length - 1) {
                  nextBook = books[bookIndex + 1];
                  nextChapter = 1;
                } else {
                  nextChapter = chapterCounts[currentBook] ?? 1;
                }
              }
              setBook(nextBook);
              setChapter(String(nextChapter));
              void loadPassage(`${nextBook} ${nextChapter}`);
            }}
            onSave={() => addSavedPassage(selectedVerses.length ? "verse" : "chapter", selectedVerses.length ? passage.verses.filter((verse) => selectedVerses.includes(verse.verse)) : undefined)}
            bookmarked={bookmarked} onJournal={() => openComposer()}
          />
        )}

        {page === "journal" && (
          <JournalPage
            entries={filteredJournal} total={data.journal.length} search={search} setSearch={setSearch}
            filterBook={filterBook} setFilterBook={setFilterBook} onAdd={() => openComposer()}
            onEdit={openComposer} onDelete={deleteEntry} onFavorite={toggleFavorite}
            onShare={(entry) => void shareAsImage(entry.reference, [
              { label: "Scripture", text: entry.passage },
              { label: "Reflection", text: entry.reflection },
              { label: "What I learned", text: entry.learning },
              { label: "Carrying it forward", text: entry.application },
            ])}
            onExport={() => exportJournal(filteredJournal)}
          />
        )}
        {page === "saved" && <SavedPage items={data.saved} search={search} setSearch={setSearch} onRemove={(id) => setData((current) => ({ ...current, saved: current.saved.filter((item) => item.id !== id) }))} onRead={(item) => { void loadPassage(item.reference); navigate("reader"); }} />}
        {page === "timeline" && <TimelinePage entries={data.journal} onEdit={openComposer} />}
      </main>

      <nav className="mobile-bottom-nav" aria-label="Main navigation">
        <NavButton icon={<Leaf size={18} />} label="Today" active={page === "home"} onClick={() => navigate("home")} />
        <NavButton icon={<BookOpen size={18} />} label="Read" active={page === "reader"} onClick={() => navigate("reader")} />
        <NavButton icon={<Library size={18} />} label="Journal" active={page === "journal"} onClick={() => navigate("journal")} />
        <NavButton icon={<Bookmark size={18} />} label="Saved" active={page === "saved"} onClick={() => navigate("saved")} />
        <NavButton icon={<Clock3 size={18} />} label="Timeline" active={page === "timeline"} onClick={() => navigate("timeline")} />
      </nav>

      {composerOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setComposerOpen(false); }}>
          <section className="journal-modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading">
            <div className="modal-top">
              <div><p className="eyebrow">{editing ? "REVISIT YOUR THOUGHTS" : "A MOMENT TO REFLECT"}</p><h2 id="modal-heading">{editing ? "Edit reflection" : "New reflection"}</h2></div>
              <button className="icon-button" onClick={() => setComposerOpen(false)} aria-label="Close"><X size={18} /></button>
            </div>
            <p className="modal-reference"><BookOpen size={15} /> {editing?.reference ?? (selectedVerses.length ? getReference(passage, passage.verses.filter((verse) => selectedVerses.includes(verse.verse))) : passage.reference)}</p>
            <blockquote className="modal-verse">{editing?.passage ?? (selectedPassageText || passage.verses.slice(0, 2).map((verse) => verse.text).join(" "))}</blockquote>
            <label className="field-label">My reflection<textarea rows={3} placeholder="What is on your mind?" value={form.reflection} onChange={(event) => setForm({ ...form, reflection: event.target.value })} /></label>
            <label className="field-label">What I learned<textarea rows={2} placeholder="A thought I want to remember..." value={form.learning} onChange={(event) => setForm({ ...form, learning: event.target.value })} /></label>
            <label className="field-label">How I can apply this<textarea rows={2} placeholder="One small way to carry this with me..." value={form.application} onChange={(event) => setForm({ ...form, application: event.target.value })} /></label>
            <label className="field-label">Topic <input value={form.topic} onChange={(event) => setForm({ ...form, topic: event.target.value })} placeholder="e.g. patience, new beginnings" /></label>
            <div className="modal-actions"><span className="private-caption"><span className="privacy-dot" />Private to this device</span><button className="button button-dark" onClick={saveEntry}><Check size={15} /> Save reflection</button></div>
          </section>
        </div>
      )}
    </div>
  );
}

function pageTitle(page: Page) {
  return { home: "Today", reader: "Read Scripture", journal: "My journal", saved: "Saved passages", timeline: "Growth timeline" }[page];
}

function NavButton({ icon, label, active, count, onClick }: { icon: React.ReactNode; label: string; active: boolean; count?: number; onClick: () => void }) {
  return <button className={`nav-item ${active ? "nav-active" : ""}`} aria-current={active ? "page" : undefined} onClick={onClick}>{icon}<span>{label}</span>{count ? <span className="nav-count">{count}</span> : null}</button>;
}

function HomePage(props: {
  feeling: string; setFeeling: (value: string) => void; findScripture: () => void;
  recommendation: Recommendation | null; loading: boolean; onDiscover: () => void;
  onRead: (reference: string) => void; onSaveRecommendation: () => void;
  recommendationSaved: boolean; savedCount: number; journalCount: number; readingStreak: number;
}) {
  const { feeling, setFeeling, findScripture, recommendation, loading, onDiscover, onRead, onSaveRecommendation } = props;
  return (
    <div className="page-content home-page">
      <section className="welcome-row">
        <div><p className="eyebrow">{new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(new Date()).toUpperCase()}</p><h1>A little space<br /><em>for what matters.</em></h1></div>
        <div className="welcome-mark"><span>“</span><p>Be still, and know<br />that I am God.</p><small>PSALM 46:10</small></div>
      </section>
      <section className="daily-verse">
        <div className="daily-heading"><span className="verse-number">01</span><span className="eyebrow">📖 A THOUGHT FOR TODAY</span><span className="thin-rule" /></div>
        <div className="daily-body"><blockquote>“He restoreth my soul: he leadeth me in the paths of righteousness for his name's sake.”</blockquote><div className="daily-meta"><span>Psalm 23:3 <span className="meta-divider">·</span> KJV</span><button className="text-button" onClick={() => onRead("Psalm 23")}>Read the chapter <ArrowRight size={14} /></button></div></div>
      </section>
      <section className="explore-section">
        <div className="section-heading"><div><p className="eyebrow">BEGIN WHERE YOU ARE</p><h2>Find your next step</h2></div><span className="section-note">Three ways to spend a moment in the Word</span></div>
        <div className="explore-grid">
          <article className="explore-card discovery-card"><div className="card-kicker"><span className="card-icon"><Sparkles size={16} /></span><span>01 / OPEN A PAGE</span></div><h3>Let the pages<br />find you.</h3><p>Take a moment with a chapter chosen just for today.</p><button className="button button-dark" onClick={onDiscover} disabled={loading}>{loading ? "Finding a chapter..." : "Discover a chapter"}<ArrowRight size={15} /></button></article>
          <article className="explore-card search-card"><div className="card-kicker"><span className="card-icon"><Search size={16} /></span><span>02 / MEET THIS MOMENT</span></div><h3>What’s on<br />your heart?</h3><p>Share what you're carrying. Find a passage to sit with.</p><form className="feeling-form" onSubmit={(event) => { event.preventDefault(); findScripture(); }}><textarea aria-label="Describe how you are feeling" rows={2} value={feeling} onChange={(event) => setFeeling(event.target.value)} placeholder="I've been feeling..."></textarea><button type="submit" className="round-submit" aria-label="Find a passage"><ArrowRight size={17} /></button></form></article>
          <article className="explore-card choose-card"><div className="card-kicker"><span className="card-icon"><BookOpen size={16} /></span><span>03 / TAKE YOUR TIME</span></div><h3>Know where<br />you want to go?</h3><p>Choose a book and chapter at your own pace.</p><button className="button button-outline" onClick={() => onRead("Psalm 23")}>Choose a passage<ArrowRight size={15} /></button></article>
        </div>
      </section>
      {recommendation && (
        <section className="recommendation">
          <div className="recommend-top"><div><p className="eyebrow">A PASSAGE TO SIT WITH</p><h2>{recommendation.theme}</h2></div><span className="context-tag">A thoughtful suggestion</span></div>
          <div className="recommend-content"><div><p className="recommend-ref">{recommendation.reference}</p><p className="recommend-context">{recommendation.context}</p><p className="recommend-reason">{recommendation.reason}</p></div><div className="reflection-prompt"><span className="eyebrow">A FEW QUESTIONS</span>{recommendation.questions.map((question) => <p key={question}>“{question}”</p>)}<p className="application-tip"><strong>A small practice</strong><br />{recommendation.application}</p></div></div>
          <div className="recommend-actions"><button className="button button-dark" onClick={() => onRead(recommendation.reference)}>Read this passage<ArrowRight size={15} /></button><button className="button button-outline" onClick={onSaveRecommendation} disabled={loading}><Bookmark size={15} />{loading ? "Saving..." : props.recommendationSaved ? "Saved to library" : "Save passage"}</button></div>
          <p className="gentle-disclaimer">A reflection aid, not a direct message from God. Read in your own context.</p>
        </section>
      )}
      <section className="below-fold-row">
        <div className="quote-note"><span className="eyebrow">A GENTLE REMINDER</span><p>There is no rush here.<br /><em>Read at your own pace.</em></p><span className="note-line" /></div>
        <div className="your-practice"><div className="practice-title"><div><p className="eyebrow">YOUR PRACTICE</p><h3>A space that’s yours.</h3></div><Leaf size={19} /></div><div className="practice-stats"><div><strong>{props.readingStreak.toString().padStart(2, "0")}</strong><span>DAY STREAK</span></div><span className="practice-divider" /><div><strong>{props.journalCount.toString().padStart(2, "0")}</strong><span>REFLECTIONS</span></div><span className="practice-divider" /><div><strong>{props.savedCount.toString().padStart(2, "0")}</strong><span>PASSAGES KEPT</span></div></div><p>Small moments of attention add up, in their own time.</p></div>
      </section>
    </div>
  );
}

function ReaderPage(props: {
  passage: Passage; book: string; setBook: (book: string) => void; chapter: string;
  setChapter: (chapter: string) => void; translation: string; setTranslation: (version: string) => void;
  loading: boolean; selectedVerses: number[]; setSelectedVerses: (verses: number[]) => void;
  readingStyle: ReadingStyle; fontSize: number;
  onReadingStyleChange: (style: ReadingStyle) => void; onFontSizeChange: (fontSize: number) => void;
  onShare: () => void;
  onLoad: () => void; onNavigateChapter: (delta: number, fromPassage?: Passage) => void; onSave: () => void;
  bookmarked: boolean; onJournal: () => void;
}) {
  const { passage, book, setBook, chapter, setChapter, translation, setTranslation, loading, selectedVerses, setSelectedVerses, readingStyle, fontSize, onReadingStyleChange, onFontSizeChange, onShare, onLoad, onNavigateChapter, onSave, bookmarked, onJournal } = props;
  const [rsvpActive, setRsvpActive] = useState(false);
  const [rsvpPlaying, setRsvpPlaying] = useState(false);
  const [rsvpSpeed, setRsvpSpeed] = useState(240);
  const [rsvpWordIndex, setRsvpWordIndex] = useState(0);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioError, setAudioError] = useState("");
  const [autoContinue, setAutoContinue] = useState(true);
  const [pendingAutoReference, setPendingAutoReference] = useState("");
  const audioSessionRef = useRef(0);
  const autoContinueRef = useRef(autoContinue);
  autoContinueRef.current = autoContinue;
  const toggleVerse = (number: number) => setSelectedVerses(selectedVerses.includes(number) ? selectedVerses.filter((item) => item !== number) : [...selectedVerses, number].sort((a, b) => a - b));
  const ot = (testamentBooks["Old Testament"] as readonly string[]).includes(book);
  const rsvpWords = passage.verses.flatMap((verse) => verse.text.trim().split(/\s+/));

  useEffect(() => {
    if (!rsvpActive || !rsvpPlaying) return;
    const timer = window.setTimeout(() => {
      if (rsvpWordIndex + 1 >= rsvpWords.length) setRsvpPlaying(false);
      else setRsvpWordIndex((index) => index + 1);
    }, 60000 / rsvpSpeed);
    return () => window.clearTimeout(timer);
  }, [rsvpActive, rsvpPlaying, rsvpSpeed, rsvpWordIndex, rsvpWords.length]);

  const speakVerse = (index: number, session: number) => {
    if (session !== audioSessionRef.current) return;
    const verse = passage.verses[index];
    if (!verse) {
      setAudioPlaying(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(verse.text);
    utterance.lang = "en";
    utterance.onstart = () => {
      if (session === audioSessionRef.current) setAudioPlaying(true);
    };
    utterance.onend = () => {
      if (session !== audioSessionRef.current) return;
      if (index + 1 < passage.verses.length) {
        speakVerse(index + 1, session);
        return;
      }
      const currentBookIndex = (books as readonly string[]).indexOf(passage.book);
      const currentBookLastChapter = chapterCounts[passage.book] ?? 1;
      const nextReference = passage.chapter < currentBookLastChapter
        ? `${passage.book} ${passage.chapter + 1}`
        : currentBookIndex < books.length - 1
          ? `${books[currentBookIndex + 1]} 1`
          : "";
      if (autoContinueRef.current && nextReference) {
        setPendingAutoReference(nextReference);
        onNavigateChapter(1, passage);
      } else {
        setAudioPlaying(false);
      }
    };
    utterance.onerror = (event) => {
      if (session !== audioSessionRef.current || event.error === "interrupted" || event.error === "canceled") return;
      setAudioPlaying(false);
      setAudioError("Audio playback failed. Check your device volume and speech settings, then try again.");
    };
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    audioSessionRef.current += 1;
    window.speechSynthesis?.cancel();
    setAudioError("");
    setRsvpActive(false);
    setRsvpPlaying(false);
    setRsvpWordIndex(0);
    if (!pendingAutoReference) setAudioPlaying(false);
    return () => {
      audioSessionRef.current += 1;
      window.speechSynthesis?.cancel();
    };
  }, [passage]);

  useEffect(() => {
    if (!pendingAutoReference || loading) return;
    if (`${passage.book} ${passage.chapter}` !== pendingAutoReference) {
      setPendingAutoReference("");
      setAudioPlaying(false);
      return;
    }
    setPendingAutoReference("");
    const session = ++audioSessionRef.current;
    setAudioError("");
    setAudioPlaying(true);
    speakVerse(0, session);
  }, [pendingAutoReference, loading, passage]);

  const toggleAudio = () => {
    if (pendingAutoReference && loading) {
      setPendingAutoReference("");
      setAudioPlaying(false);
      window.speechSynthesis?.cancel();
      return;
    }
    if (loading) return;
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      setAudioError("Audio reading is not supported in this browser. Try a current version of Chrome, Safari, or Edge.");
      return;
    }
    setAudioError("");
    if (audioPlaying && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setAudioPlaying(false);
      return;
    }
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setAudioPlaying(true);
      return;
    }
    const session = ++audioSessionRef.current;
    setAudioPlaying(true);
    speakVerse(0, session);
  };

  const renderVerseText = (text: string) => text.split(/(\s+)/).map((part, index) => {
    if (/^\s+$/.test(part)) return part;
    if (readingStyle === "bionic") {
      const match = part.match(/^([^A-Za-z0-9]*)([A-Za-z0-9]+)(.*)$/);
      if (!match) return part;
      const [, leading, word, trailing] = match;
      const boldLength = Math.ceil(word.length / 2);
      return <span key={index}>{leading}<strong>{word.slice(0, boldLength)}</strong>{word.slice(boldLength)}{trailing}</span>;
    }
    return part;
  });
  let beelineWordIndex = 0;
  const renderPassageVerse = (verse: Verse) => {
    if (readingStyle !== "beeline") return renderVerseText(verse.text);
    const colors = ["#294f38", "#476b4b", "#55766c", "#4b6471"];
    return verse.text.split(/(\s+)/).map((part, index) => {
      if (/^\s+$/.test(part)) return part;
      const color = colors[beelineWordIndex++ % colors.length];
      return <span key={index} style={{ color }}>{part}</span>;
    });
  };

  return (
    <div className="page-content reader-page">
      <div className="page-intro"><p className="eyebrow">SLOW DOWN & LISTEN</p><h1>Read Scripture</h1><p>A quiet place to spend time with the text.</p></div>
      <div className="reader-controls">
        <label><span>BOOK</span><div className="select-wrap"><select value={book} onChange={(event) => { setBook(event.target.value); setChapter("1"); }}><optgroup label="Old Testament">{testamentBooks["Old Testament"].map((item) => <option key={item}>{item}</option>)}</optgroup><optgroup label="New Testament">{testamentBooks["New Testament"].map((item) => <option key={item}>{item}</option>)}</optgroup></select><ChevronDown size={14} /></div></label>
        <label><span>CHAPTER</span><div className="chapter-control"><button aria-label="Previous chapter" onClick={() => onNavigateChapter(-1)}><ChevronLeft size={15} /></button><input type="number" min="1" max={chapterCounts[book] ?? 1} value={chapter} onChange={(event) => setChapter(event.target.value)} onBlur={() => { const max = chapterCounts[book] ?? 1; const next = Math.min(max, Math.max(1, Number(chapter) || 1)); setChapter(String(next)); }} /><button aria-label="Next chapter" onClick={() => onNavigateChapter(1)}><ChevronRight size={15} /></button></div></label>
        <label><span>TRANSLATION</span><div className="select-wrap"><select value={translation} onChange={(event) => setTranslation(event.target.value)}><option value="KJV">King James Version</option><option value="WEB">World English Bible</option><option value="NLT">New Living Translation</option></select><ChevronDown size={14} /></div></label>
        <button className="button button-dark reader-load" onClick={onLoad} disabled={loading}>{loading ? "Loading..." : translation === "NLT" ? "Open NLT chapter" : "Open chapter"}<ArrowRight size={15} /></button>
      </div>
      {translation === "NLT" ? (
        <>
          <section className="translation-note">
            <span className="translation-note-icon">📖</span>
            <div><h2>New Living Translation</h2><p>Reading this chapter from BibleGateway, the NLT’s authorized source.</p></div>
          </section>
          <div className="nlt-frame">
            <iframe
              title={`${book} ${chapter} in the New Living Translation`}
              src={`https://www.biblegateway.com/passage/?search=${encodeURIComponent(`${book} ${chapter}`)}&version=NLT`}
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </>
      ) : <>
      <div className="reading-tools" aria-label="Reading preferences">
        <label className="reading-style-control"><span>READING STYLE</span><select value={readingStyle} onChange={(event) => { const style = event.target.value; onReadingStyleChange(style === "bionic" || style === "beeline" ? style : "standard"); }}><option value="standard">Standard</option><option value="bionic">Bionic-style bolding</option><option value="beeline">BeeLine-style color</option></select></label>
        <label className="font-size-control"><span>TEXT SIZE <strong>{fontSize}px</strong></span><input aria-label="Scripture text size" type="range" min="18" max="32" step="1" value={fontSize} onChange={(event) => onFontSizeChange(Number(event.target.value))} /></label>
        <button className={`tool-button ${rsvpActive ? "tool-selected" : ""}`} aria-pressed={rsvpActive} onClick={() => { setRsvpActive(!rsvpActive); setRsvpPlaying(!rsvpActive); setRsvpWordIndex(0); }} disabled={loading}><Play size={15} />{rsvpActive ? "Exit RSVP" : "Read one word at a time"}</button>
        <label className="auto-continue-control"><input type="checkbox" checked={autoContinue} onChange={(event) => { setAutoContinue(event.target.checked); if (!event.target.checked && pendingAutoReference) { setPendingAutoReference(""); setAudioPlaying(false); } }} /><span>Auto-play next chapter</span></label>
        <button className="tool-button" onClick={toggleAudio} aria-pressed={audioPlaying} disabled={loading && !pendingAutoReference}><Volume2 size={16} />{pendingAutoReference && loading ? "Cancel next chapter" : audioPlaying ? "Pause audio" : window.speechSynthesis?.paused ? "Resume audio" : "Listen to chapter"}</button>
      </div>
      {(audioError || audioPlaying) && <p className={`reader-audio-status ${audioError ? "reader-audio-error" : ""}`} role="status">{audioError || "Reading this chapter aloud…"}</p>}
      <div className="reader-toolbar"><span>{ot ? "OLD TESTAMENT" : "NEW TESTAMENT"} <span className="meta-divider">·</span> {passage.translation}</span><div><button className={`tool-button ${bookmarked ? "tool-selected" : ""}`} onClick={onSave}><Bookmark size={15} />{bookmarked ? "Saved" : "Save chapter"}</button><button className="tool-button" onClick={onJournal}><Plus size={15} />Reflect</button><button className="tool-button" onClick={onShare} disabled={loading}><Share2 size={15} />{selectedVerses.length ? "Share selection" : "Share chapter"}</button></div></div>
      <article className="scripture-paper">
        <div className="scripture-title"><p className="eyebrow">THE HOLY BIBLE <span className="meta-divider">·</span> {passage.translation}</p><h2>{passage.book} <span>{passage.chapter}</span></h2><div className="title-rule" /></div>
        {loading ? <div className="loading-state"><span className="loading-dot" />Opening the text...</div> : (
          rsvpActive
            ? <div className="rsvp-reader">
                <p className="eyebrow">RAPID SERIAL VISUAL PRESENTATION</p>
                <p className="rsvp-word" aria-live="polite">{rsvpWords[rsvpWordIndex] ?? "—"}</p>
                <p className="rsvp-progress">Word {Math.min(rsvpWordIndex + 1, rsvpWords.length)} of {rsvpWords.length}</p>
                <div className="rsvp-controls">
                  <button className="icon-button" aria-label="Previous word" onClick={() => { setRsvpPlaying(false); setRsvpWordIndex((index) => Math.max(0, index - 1)); }} disabled={rsvpWordIndex === 0}><ChevronLeft size={18} /></button>
                  <button className="button button-dark" onClick={() => setRsvpPlaying(!rsvpPlaying)}>{rsvpPlaying ? <Pause size={15} /> : <Play size={15} />}{rsvpPlaying ? "Pause" : "Play"}</button>
                  <button className="icon-button" aria-label="Next word" onClick={() => { setRsvpPlaying(false); setRsvpWordIndex((index) => Math.min(rsvpWords.length - 1, index + 1)); }} disabled={rsvpWordIndex >= rsvpWords.length - 1}><ChevronRight size={18} /></button>
                </div>
                <label className="rsvp-speed">Speed <input aria-label="RSVP reading speed in words per minute" type="range" min="120" max="600" step="30" value={rsvpSpeed} onChange={(event) => setRsvpSpeed(Number(event.target.value))} /><strong>{rsvpSpeed} WPM</strong></label>
              </div>
            : <div className="verses" style={{ fontSize: `${fontSize}px` }}>
                {passage.verses.map((verse) => <button key={verse.verse} className={`verse ${selectedVerses.includes(verse.verse) ? "verse-selected" : ""}`} onClick={() => toggleVerse(verse.verse)} aria-pressed={selectedVerses.includes(verse.verse)}><span className="verse-num">{verse.verse}</span><span>{renderPassageVerse(verse)}</span>{selectedVerses.includes(verse.verse) && <Check size={14} className="verse-check" />}</button>)}
              </div>
        )}
        {!loading && <div className="reader-endnote"><span>—</span><p>Take what you need from this reading.</p><span>—</span></div>}
      </article>
      <div className="reader-footer"><span>{selectedVerses.length ? `${selectedVerses.length} verse${selectedVerses.length === 1 ? "" : "s"} selected` : "Select a verse to keep it close or reflect on it."}</span><div><button className="button button-outline chapter-nav-button" onClick={() => onNavigateChapter(-1)} disabled={loading}><ChevronLeft size={15} />Previous chapter</button><button className="button button-outline" onClick={onSave} disabled={!selectedVerses.length}>{bookmarked ? <Check size={15} /> : <Bookmark size={15} />}{bookmarked ? "Passage saved" : "Save selection"}</button><button className="button button-dark" onClick={onJournal}><Plus size={15} />Write a reflection</button><button className="button button-outline chapter-nav-button" onClick={() => onNavigateChapter(1)} disabled={loading}>Next chapter<ChevronRight size={15} /></button></div></div>
      </>}
    </div>
  );
}

function JournalPage({ entries, total, search, setSearch, filterBook, setFilterBook, onAdd, onEdit, onDelete, onFavorite, onShare, onExport }: {
  entries: JournalEntry[]; total: number; search: string; setSearch: (value: string) => void; filterBook: string;
  setFilterBook: (value: string) => void; onAdd: () => void; onEdit: (entry: JournalEntry) => void;
  onDelete: (id: string) => void; onFavorite: (id: string) => void;
  onShare: (entry: JournalEntry) => void; onExport: () => void;
}) {
  return <div className="page-content collection-page">
    <div className="collection-intro"><div><p className="eyebrow">PRIVATE, JUST FOR YOU</p><h1>My journal</h1><p>A place to notice what stays with you.</p></div><button className="button button-dark" onClick={onAdd}><Plus size={15} />New reflection</button></div>
    <div className="collection-tools"><div className="search-field"><Search size={16} /><input placeholder="Search your reflections..." value={search} onChange={(event) => setSearch(event.target.value)} /></div><div className="filter-field"><select value={filterBook} onChange={(event) => setFilterBook(event.target.value)}><option>All books</option>{books.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></div><button className="quiet-button" onClick={onExport} disabled={!entries.length}><ArrowDown size={15} />Print / PDF</button></div>
    <div className="list-meta">{entries.length} {entries.length === 1 ? "reflection" : "reflections"}{total !== entries.length ? ` · ${total} total` : ""}<span>NEWEST FIRST</span></div>
    {entries.length ? <div className="journal-list">{entries.map((entry) => <JournalCard key={entry.id} entry={entry} onEdit={onEdit} onDelete={onDelete} onFavorite={onFavorite} onShare={onShare} />)}</div> : <EmptyState icon={<Leaf size={20} />} title={total ? "No reflections found" : "Your page is still blank"} message={total ? "Try a different search or book filter." : "When a passage speaks to you, take a moment to write it down."} action={total ? undefined : onAdd} actionLabel="Write your first reflection" />}
  </div>;
}

function JournalCard({ entry, onEdit, onDelete, onFavorite, onShare }: { entry: JournalEntry; onEdit: (entry: JournalEntry) => void; onDelete: (id: string) => void; onFavorite: (id: string) => void; onShare: (entry: JournalEntry) => void }) {
  return <article className="journal-card"><div className="journal-card-top"><div><p className="journal-date">{new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(entry.createdAt))}</p><h2>{entry.reference}</h2></div><button className={`icon-button favorite-button ${entry.favorite ? "is-favorite" : ""}`} onClick={() => onFavorite(entry.id)} aria-label={entry.favorite ? "Remove favorite" : "Favorite reflection"}><Heart size={17} fill={entry.favorite ? "currentColor" : "none"} /></button></div><blockquote>{entry.passage}</blockquote>{entry.reflection && <ReflectionSection title="MY REFLECTION" text={entry.reflection} />}{entry.learning && <ReflectionSection title="WHAT I LEARNED" text={entry.learning} />}{entry.application && <ReflectionSection title="CARRYING IT FORWARD" text={entry.application} />}{entry.topic && <span className="topic-tag">{entry.topic}</span>}<div className="journal-card-actions"><button onClick={() => onShare(entry)}><Download size={15} />Share image</button><button onClick={() => onEdit(entry)}>Edit reflection</button><button onClick={() => onDelete(entry.id)}>Delete</button></div></article>;
}

function ReflectionSection({ title, text }: { title: string; text: string }) {
  return <div className="reflection-section"><span>{title}</span><p>{text}</p></div>;
}

function SavedPage({ items, search, setSearch, onRemove, onRead }: { items: SavedPassage[]; search: string; setSearch: (value: string) => void; onRemove: (id: string) => void; onRead: (item: SavedPassage) => void }) {
  const visible = items.filter((item) => `${item.reference} ${item.text} ${item.kind}`.toLowerCase().includes(search.toLowerCase()));
  return <div className="page-content collection-page"><div className="collection-intro"><div><p className="eyebrow">KEEP WHAT SPEAKS TO YOU</p><h1>Saved passages</h1><p>Scripture you want to return to.</p></div></div><div className="collection-tools"><div className="search-field"><Search size={16} /><input placeholder="Search saved Scripture..." value={search} onChange={(event) => setSearch(event.target.value)} /></div><span className="saved-count">{items.length} saved</span></div>{visible.length ? <div className="saved-grid">{visible.map((item) => <article className="saved-card" key={item.id}><div className="saved-card-top"><span className="saved-kind">{item.kind === "recommended" ? "A SUGGESTION" : item.kind === "chapter" ? "CHAPTER" : "VERSE"}</span><button className="icon-button" onClick={() => onRemove(item.id)} aria-label={`Remove ${item.reference}`}><X size={16} /></button></div><h2>{item.reference}</h2><blockquote>{item.text}</blockquote><div className="saved-card-bottom"><span>{new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(item.createdAt))}</span><button className="text-button" onClick={() => onRead(item)}>Read again <ArrowRight size={14} /></button></div></article>)}</div> : <EmptyState icon={<Bookmark size={20} />} title={items.length ? "Nothing found" : "Keep a passage close"} message={items.length ? "Try another search." : "Save a verse or chapter while reading, and it will find a home here."} />}</div>;
}

function TimelinePage({ entries, onEdit }: { entries: JournalEntry[]; onEdit: (entry: JournalEntry) => void }) {
  const ordered = [...entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return <div className="page-content collection-page timeline-page"><div className="collection-intro"><div><p className="eyebrow">LOOKING BACK, GENTLY</p><h1>Growth timeline</h1><p>Not a measure of progress. Just a record of what mattered.</p></div></div>{ordered.length ? <div className="timeline-list">{ordered.map((entry, index) => <article className="timeline-entry" key={entry.id}><div className="timeline-marker"><span>{String(index + 1).padStart(2, "0")}</span><i /></div><div className="timeline-content"><p className="journal-date">{new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" }).format(new Date(entry.createdAt))}</p><button className="timeline-reference" onClick={() => onEdit(entry)}>{entry.reference}<ArrowRight size={14} /></button><p className="timeline-reflection">{entry.reflection || entry.learning || entry.application}</p>{entry.topic && <span className="topic-tag">{entry.topic}</span>}</div></article>)}</div> : <EmptyState icon={<Clock3 size={20} />} title="Your story will take shape here" message="As you write reflections, you can return to them in the order they came." />}</div>;
}

function EmptyState({ icon, title, message, action, actionLabel }: { icon: React.ReactNode; title: string; message: string; action?: () => void; actionLabel?: string }) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><h2>{title}</h2><p>{message}</p>{action && <button className="button button-outline" onClick={action}>{actionLabel}<ArrowRight size={14} /></button>}</div>;
}

function exportJournal(entries: JournalEntry[]) {
  const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    window.alert("Allow pop-ups for this page to print or save your journal as a PDF.");
    return;
  }
  printWindow.opener = null;
  const entriesHtml = entries.map((entry) => `
    <article>
      <p class="date">${escapeHtml(new Intl.DateTimeFormat("en", { dateStyle: "long", timeStyle: "short" }).format(new Date(entry.createdAt)))}</p>
      <h2>${escapeHtml(entry.reference)}</h2>
      <blockquote>${escapeHtml(entry.passage)}</blockquote>
      ${entry.reflection ? `<section><h3>My reflection</h3><p>${escapeHtml(entry.reflection).replace(/\n/g, "<br>")}</p></section>` : ""}
      ${entry.learning ? `<section><h3>What I learned</h3><p>${escapeHtml(entry.learning).replace(/\n/g, "<br>")}</p></section>` : ""}
      ${entry.application ? `<section><h3>How I can apply this</h3><p>${escapeHtml(entry.application).replace(/\n/g, "<br>")}</p></section>` : ""}
      ${entry.topic ? `<p class="topic">${escapeHtml(entry.topic)}</p>` : ""}
    </article>`).join("");
  printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>VERSE journal</title><style>
    body{color:#292f28;font:14px Georgia,serif;line-height:1.65;margin:48px auto;max-width:680px;padding:0 24px}
    header{border-bottom:1px solid #dfe2d9;margin-bottom:28px;padding-bottom:18px}
    header p,.date,h3{color:#788374;font:10px Arial,sans-serif;letter-spacing:1px;text-transform:uppercase}
    header h1{font-size:30px;font-weight:normal;margin:6px 0}
    article{border-bottom:1px solid #e3e3dc;margin:0 0 25px;padding:0 0 22px}
    h2{color:#405940;font-size:23px;font-weight:normal;margin:4px 0 12px}
    blockquote{border-left:1px solid #9aab94;color:#555f54;margin:0 0 18px;padding-left:13px}
    h3{margin:14px 0 5px} section p{margin:0;white-space:pre-wrap}.topic{color:#687762;font-size:11px}
    @media print{body{margin:0 auto;padding:0 10px}article{break-inside:avoid}}
  </style></head><body><header><p>VERSE · A PERSONAL JOURNAL</p><h1>Reflections</h1></header>${entriesHtml}</body></html>`);
  printWindow.document.close();
  printWindow.focus();
  printWindow.onafterprint = () => printWindow.close();
  printWindow.print();
  window.setTimeout(() => {
    if (!printWindow.closed) printWindow.close();
  }, 30000);
}

export default App;
