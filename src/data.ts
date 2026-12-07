export type Verse = { verse: number; text: string };
export type Passage = {
  reference: string;
  book: string;
  chapter: number;
  verses: Verse[];
  translation: string;
};
export type JournalEntry = {
  id: string;
  createdAt: string;
  reference: string;
  passage: string;
  reflection: string;
  learning: string;
  application: string;
  topic: string;
  favorite: boolean;
};
export type SavedPassage = {
  id: string;
  reference: string;
  text: string;
  kind: "chapter" | "verse" | "recommended";
  createdAt: string;
};

export const testamentBooks = {
  "Old Testament": [
    "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua",
    "Judges", "Ruth", "1 Samuel", "2 Samuel", "1 Kings", "2 Kings",
    "1 Chronicles", "2 Chronicles", "Ezra", "Nehemiah", "Esther", "Job",
    "Psalms", "Proverbs", "Ecclesiastes", "Song of Solomon", "Isaiah",
    "Jeremiah", "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel",
    "Amos", "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah",
    "Haggai", "Zechariah", "Malachi",
  ],
  "New Testament": [
    "Matthew", "Mark", "Luke", "John", "Acts", "Romans", "1 Corinthians",
    "2 Corinthians", "Galatians", "Ephesians", "Philippians", "Colossians",
    "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus",
    "Philemon", "Hebrews", "James", "1 Peter", "2 Peter", "1 John", "2 John",
    "3 John", "Jude", "Revelation",
  ],
} as const;

export const chapterCounts: Record<string, number> = {
  Genesis: 50, Exodus: 40, Leviticus: 27, Numbers: 36, Deuteronomy: 34,
  Joshua: 24, Judges: 21, Ruth: 4, "1 Samuel": 31, "2 Samuel": 24,
  "1 Kings": 22, "2 Kings": 25, "1 Chronicles": 29, "2 Chronicles": 36,
  Ezra: 10, Nehemiah: 13, Esther: 10, Job: 42, Psalms: 150, Proverbs: 31,
  Ecclesiastes: 12, "Song of Solomon": 8, Isaiah: 66, Jeremiah: 52,
  Lamentations: 5, Ezekiel: 48, Daniel: 12, Hosea: 14, Joel: 3, Amos: 9,
  Obadiah: 1, Jonah: 4, Micah: 7, Nahum: 3, Habakkuk: 3, Zephaniah: 3,
  Haggai: 2, Zechariah: 14, Malachi: 4,
  Matthew: 28, Mark: 16, Luke: 24, John: 21, Acts: 28, Romans: 16,
  "1 Corinthians": 16, "2 Corinthians": 13, Galatians: 6, Ephesians: 6,
  Philippians: 4, Colossians: 4, "1 Thessalonians": 5, "2 Thessalonians": 3,
  "1 Timothy": 6, "2 Timothy": 4, Titus: 3, Philemon: 1, Hebrews: 13,
  James: 5, "1 Peter": 5, "2 Peter": 3, "1 John": 5, "2 John": 1,
  "3 John": 1, Jude: 1, Revelation: 22,
};

export const fallbackPassages: Passage[] = [
  {
    reference: "Psalm 23",
    book: "Psalms",
    chapter: 23,
    translation: "KJV",
    verses: [
      { verse: 1, text: "The Lord is my shepherd; I shall not want." },
      { verse: 2, text: "He maketh me to lie down in green pastures: he leadeth me beside the still waters." },
      { verse: 3, text: "He restoreth my soul: he leadeth me in the paths of righteousness for his name's sake." },
      { verse: 4, text: "Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me." },
      { verse: 5, text: "Thou preparest a table before me in the presence of mine enemies: thou anointest my head with oil; my cup runneth over." },
      { verse: 6, text: "Surely goodness and mercy shall follow me all the days of my life: and I will dwell in the house of the Lord for ever." },
    ],
  },
  {
    reference: "Matthew 6",
    book: "Matthew",
    chapter: 6,
    translation: "KJV",
    verses: [
      { verse: 25, text: "Therefore I say unto you, Take no thought for your life, what ye shall eat, or what ye shall drink; nor yet for your body, what ye shall put on. Is not the life more than meat, and the body than raiment?" },
      { verse: 26, text: "Behold the fowls of the air: for they sow not, neither do they reap, nor gather into barns; yet your heavenly Father feedeth them. Are ye not much better than they?" },
      { verse: 27, text: "Which of you by taking thought can add one cubit unto his stature?" },
      { verse: 28, text: "And why take ye thought for raiment? Consider the lilies of the field, how they grow; they toil not, neither do they spin:" },
      { verse: 29, text: "And yet I say unto you, That even Solomon in all his glory was not arrayed like one of these." },
      { verse: 30, text: "Wherefore, if God so clothe the grass of the field, which to day is, and to morrow is cast into the oven, shall he not much more clothe you, O ye of little faith?" },
      { verse: 31, text: "Therefore take no thought, saying, What shall we eat? or, What shall we drink? or, Wherewithal shall we be clothed?" },
      { verse: 32, text: "For after all these things do the Gentiles seek: for your heavenly Father knoweth that ye have need of all these things." },
      { verse: 33, text: "But seek ye first the kingdom of God, and his righteousness; and all these things shall be added unto you." },
      { verse: 34, text: "Take therefore no thought for the morrow: for the morrow shall take thought for the things of itself. Sufficient unto the day is the evil thereof." },
    ],
  },
  {
    reference: "John 15",
    book: "John",
    chapter: 15,
    translation: "KJV",
    verses: [
      { verse: 1, text: "I am the true vine, and my Father is the husbandman." },
      { verse: 2, text: "Every branch in me that beareth not fruit he taketh away: and every branch that beareth fruit, he purgeth it, that it may bring forth more fruit." },
      { verse: 3, text: "Now ye are clean through the word which I have spoken unto you." },
      { verse: 4, text: "Abide in me, and I in you. As the branch cannot bear fruit of itself, except it abide in the vine; no more can ye, except ye abide in me." },
      { verse: 5, text: "I am the vine, ye are the branches: He that abideth in me, and I in him, the same bringeth forth much fruit: for without me ye can do nothing." },
      { verse: 9, text: "As the Father hath loved me, so have I loved you: continue ye in my love." },
      { verse: 10, text: "If ye keep my commandments, ye shall abide in my love; even as I have kept my Father's commandments, and abide in his love." },
      { verse: 11, text: "These things have I spoken unto you, that my joy might remain in you, and that your joy might be full." },
      { verse: 12, text: "This is my commandment, That ye love one another, as I have loved you." },
    ],
  },
];

export type Recommendation = {
  reference: string;
  theme: string;
  context: string;
  reason: string;
  questions: string[];
  application: string;
};

export function recommendPassage(description: string): Recommendation {
  const text = description.toLowerCase();
  if (/anx|worr|fear|uncertain|future|stress|overwhelm/.test(text)) {
    return {
      reference: "Matthew 6",
      theme: "Trust in uncertain seasons",
      context: "In the Sermon on the Mount, Jesus speaks to everyday needs and invites his listeners to pay attention to the present rather than be consumed by tomorrow.",
      reason: "Your words touch on uncertainty and worry. This chapter offers a perspective on what we can hold today, without promising that every concern will disappear.",
      questions: ["What feels most outside your control right now?", "What would it look like to give your attention to today?"],
      application: "Name one small thing you can tend to today, and let the rest wait for now.",
    };
  }
  if (/lonel|isolat|belong|friend|relationship|grief|loss/.test(text)) {
    return {
      reference: "Psalm 23",
      theme: "Companionship and comfort",
      context: "This psalm uses the image of a shepherd to describe steady care, even while walking through difficult places.",
      reason: "You mentioned feeling alone. The poem makes room for hard valleys while holding onto the possibility of companionship within them.",
      questions: ["Where do you most need to feel accompanied?", "Who is one person you could reach out to this week?"],
      application: "Consider sharing one honest sentence about how you are doing with someone you trust.",
    };
  }
  if (/change|grow|purpose|direction|patient|decision|choice/.test(text)) {
    return {
      reference: "John 15",
      theme: "Growth and staying connected",
      context: "Jesus uses the image of a vine and its branches to speak about connection, patience, and the kind of growth that takes time.",
      reason: "Your situation brings up questions of change and direction. This passage offers a slower picture of growth rooted in relationship, rather than urgency.",
      questions: ["What helps you feel grounded when things are changing?", "What kind of growth would feel meaningful to you?"],
      application: "Choose one grounding practice to return to this week, even for a few minutes.",
    };
  }
  return {
    reference: "Psalm 23",
    theme: "Steadiness through life's seasons",
    context: "A familiar Hebrew poem that moves through images of rest, provision, danger, and enduring goodness.",
    reason: "This passage holds both comfort and difficulty together. Read it slowly and notice which image stays with you.",
    questions: ["Which phrase feels closest to your experience today?", "What might you need more of in this season?"],
    application: "Take a quiet moment today to name one source of support you can lean on.",
  };
}
