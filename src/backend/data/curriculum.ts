/**
 * Default academic ladder — pre-nursery through postgraduate — with the
 * subject list of every class. Imported on demand from Classes → Curriculum
 * Library; safe to re-run because everything upserts on code / name.
 */

export type StageKey =
  | "pre-primary"
  | "primary"
  | "middle"
  | "secondary"
  | "intermediate"
  | "undergraduate"
  | "postgraduate";

export type CurriculumSubject = { code: string; name: string; credits: number; stage: StageKey };
export type CurriculumClass = {
  name: string;
  level: number;
  stream?: string;
  capacity: number;
  subjects: string[];
};
export type CurriculumStage = {
  key: StageKey;
  label: string;
  note: string;
  classes: CurriculumClass[];
};

const sub = (stage: StageKey) => (code: string, name: string, credits: number): CurriculumSubject => ({
  code,
  name,
  credits,
  stage,
});

const pre = sub("pre-primary");
const pri = sub("primary");
const mid = sub("middle");
const sec = sub("secondary");
const int = sub("intermediate");
const ug = sub("undergraduate");
const pg = sub("postgraduate");

/** Master subject list. `credits` = weekly periods at school, credit hours at college/university. */
export const CURRICULUM_SUBJECTS: CurriculumSubject[] = [
  pre("PRE-ENG", "English Readiness", 5),
  pre("PRE-URD", "Urdu Readiness", 5),
  pre("PRE-MTH", "Numbers & Counting", 5),
  pre("PRE-ISL", "Islamiat & Duas", 3),
  pre("PRE-GK", "General Knowledge", 2),
  pre("PRE-ART", "Art & Colouring", 2),
  pre("PRE-RHY", "Rhymes & Storytelling", 2),
  pre("PRE-PLY", "Play & Motor Skills", 3),

  pri("PRI-ENG", "English", 6),
  pri("PRI-URD", "Urdu", 6),
  pri("PRI-MTH", "Mathematics", 6),
  pri("PRI-SCI", "General Science", 4),
  pri("PRI-ISL", "Islamiat", 3),
  pri("PRI-QUR", "Quran Nazra", 3),
  pri("PRI-SST", "Social Studies", 3),
  pri("PRI-CMP", "Computer Basics", 2),
  pri("PRI-ART", "Art & Craft", 2),
  pri("PRI-PET", "Physical Education", 2),

  mid("MID-ENG", "English", 6),
  mid("MID-URD", "Urdu", 5),
  mid("MID-MTH", "Mathematics", 6),
  mid("MID-SCI", "General Science", 5),
  mid("MID-ISL", "Islamiat", 3),
  mid("MID-PST", "History & Geography of Pakistan", 3),
  mid("MID-CMP", "Computer Science", 3),
  mid("MID-ARB", "Arabic", 2),
  mid("MID-ART", "Art & Craft", 2),
  mid("MID-PET", "Physical Education", 2),

  sec("SEC-ENG", "English", 6),
  sec("SEC-URD", "Urdu", 5),
  sec("SEC-ISL", "Islamiat", 3),
  sec("SEC-PST", "Pakistan Studies", 3),
  sec("SEC-MTH", "Mathematics", 6),
  sec("SEC-PHY", "Physics", 5),
  sec("SEC-CHE", "Chemistry", 5),
  sec("SEC-BIO", "Biology", 5),
  sec("SEC-CSC", "Computer Science", 5),
  sec("SEC-GSC", "General Science", 4),
  sec("SEC-ECO", "Economics", 4),
  sec("SEC-CIV", "Civics", 4),
  sec("SEC-HIS", "History", 4),
  sec("SEC-GEO", "Geography", 4),
  sec("SEC-TQR", "Tarjuma-tul-Quran", 2),

  int("INT-ENG", "English", 4),
  int("INT-URD", "Urdu", 4),
  int("INT-ISL", "Islamic Studies", 2),
  int("INT-PST", "Pakistan Studies", 2),
  int("INT-PHY", "Physics", 5),
  int("INT-CHE", "Chemistry", 5),
  int("INT-BIO", "Biology", 5),
  int("INT-MTH", "Mathematics", 5),
  int("INT-CSC", "Computer Science", 5),
  int("INT-STA", "Statistics", 4),
  int("INT-ACC", "Principles of Accounting", 5),
  int("INT-ECO", "Economics", 4),
  int("INT-BUS", "Business Studies", 4),
  int("INT-COM", "Commerce & Banking", 4),
  int("INT-EDU", "Education", 4),
  int("INT-CIV", "Civics", 4),
  int("INT-ISH", "Islamic History", 4),
  int("INT-SOC", "Sociology", 4),
  int("INT-PSY", "Psychology", 4),

  ug("GEN-ENG101", "English Composition", 3),
  ug("GEN-ENG102", "Communication Skills", 3),
  ug("GEN-ISL101", "Islamic Studies", 2),
  ug("GEN-PST101", "Pakistan Studies", 2),
  ug("GEN-MTH101", "Calculus & Analytical Geometry", 3),
  ug("GEN-MTH102", "Discrete Structures", 3),
  ug("GEN-STA101", "Probability & Statistics", 3),
  ug("GEN-PHY101", "Applied Physics", 3),
  ug("GEN-ECO101", "Principles of Economics", 3),
  ug("GEN-PSY101", "Introduction to Psychology", 3),
  ug("GEN-SOC101", "Introduction to Sociology", 3),

  ug("CS-101", "Programming Fundamentals", 4),
  ug("CS-102", "Introduction to ICT", 3),
  ug("CS-103", "Object Oriented Programming", 4),
  ug("CS-104", "Digital Logic Design", 3),
  ug("CS-201", "Data Structures & Algorithms", 4),
  ug("CS-202", "Computer Organization & Assembly", 3),
  ug("CS-203", "Database Systems", 4),
  ug("CS-204", "Operating Systems", 3),
  ug("CS-205", "Software Engineering", 3),
  ug("CS-206", "Design & Analysis of Algorithms", 3),
  ug("CS-301", "Computer Networks", 3),
  ug("CS-302", "Artificial Intelligence", 3),
  ug("CS-303", "Web Technologies", 3),
  ug("CS-304", "Theory of Automata", 3),
  ug("CS-305", "Compiler Construction", 3),
  ug("CS-306", "Information Security", 3),
  ug("CS-307", "Mobile Application Development", 3),
  ug("CS-308", "Human Computer Interaction", 3),
  ug("CS-401", "Machine Learning", 3),
  ug("CS-402", "Cloud Computing", 3),
  ug("CS-403", "Final Year Project I", 3),
  ug("CS-404", "Final Year Project II", 3),
  ug("CS-405", "Professional Practices", 2),
  ug("CS-406", "Data Science", 3),

  ug("BA-101", "Introduction to Business", 3),
  ug("BA-102", "Principles of Management", 3),
  ug("BA-103", "Business Mathematics", 3),
  ug("BA-104", "Financial Accounting", 3),
  ug("BA-105", "Microeconomics", 3),
  ug("BA-106", "Business Communication", 3),
  ug("BA-201", "Macroeconomics", 3),
  ug("BA-202", "Cost Accounting", 3),
  ug("BA-203", "Principles of Marketing", 3),
  ug("BA-204", "Business Law", 3),
  ug("BA-205", "Financial Management", 3),
  ug("BA-206", "Human Resource Management", 3),
  ug("BA-207", "Organizational Behaviour", 3),
  ug("BA-301", "Marketing Management", 3),
  ug("BA-302", "Money & Banking", 3),
  ug("BA-303", "Entrepreneurship", 3),
  ug("BA-304", "Operations Management", 3),
  ug("BA-305", "Business Research Methods", 3),
  ug("BA-306", "Consumer Behaviour", 3),
  ug("BA-307", "Supply Chain Management", 3),
  ug("BA-401", "Strategic Management", 3),
  ug("BA-402", "International Business", 3),
  ug("BA-403", "Investment Analysis", 3),
  ug("BA-404", "Leadership & Change", 3),
  ug("BA-405", "Internship Report", 3),
  ug("BA-406", "Business Policy & Project", 3),

  ug("EN-101", "Introduction to Literature", 3),
  ug("EN-102", "Functional English", 3),
  ug("EN-103", "Phonetics & Phonology", 3),
  ug("EN-104", "Classical Poetry", 3),
  ug("EN-201", "Drama", 3),
  ug("EN-202", "The Novel", 3),
  ug("EN-203", "Introduction to Linguistics", 3),
  ug("EN-204", "American Literature", 3),
  ug("EN-205", "Literary Criticism", 3),
  ug("EN-206", "Modern Poetry", 3),
  ug("EN-301", "Postcolonial Literature", 3),
  ug("EN-302", "English Language Teaching", 3),
  ug("EN-303", "Research Methodology", 3),
  ug("EN-304", "Shakespeare Studies", 3),
  ug("EN-305", "World Literature in Translation", 3),
  ug("EN-306", "Discourse Analysis", 3),
  ug("EN-401", "Pakistani Literature in English", 3),
  ug("EN-402", "Research Thesis", 6),

  pg("MS-501", "Advanced Algorithms", 3),
  pg("MS-502", "Research Methods in Computing", 3),
  pg("MS-503", "Advanced Machine Learning", 3),
  pg("MS-504", "Distributed Systems", 3),
  pg("MS-505", "Advanced Database Systems", 3),
  pg("MS-506", "Deep Learning", 3),
  pg("MS-507", "MS Thesis I", 6),
  pg("MS-508", "MS Thesis II", 6),
  pg("MB-501", "Advanced Financial Management", 3),
  pg("MB-502", "Strategic Marketing", 3),
  pg("MB-503", "Corporate Governance", 3),
  pg("MB-504", "Managerial Economics", 3),
  pg("MB-505", "Business Analytics", 3),
  pg("MB-506", "Project Management", 3),
  pg("MB-507", "MBA Research Project", 6),
];

const SEC_CORE = ["SEC-ENG", "SEC-URD", "SEC-ISL", "SEC-PST", "SEC-TQR"];
const INT_CORE = ["INT-ENG", "INT-URD", "INT-ISL", "INT-PST"];

/** Secondary and intermediate run the same subjects across both years. */
const secondaryClasses = (): CurriculumClass[] =>
  [9, 10].flatMap((grade, i) => [
    {
      name: `Class ${grade} Science`,
      level: 12 + i,
      stream: "Science (Biology)",
      capacity: 45,
      subjects: [...SEC_CORE, "SEC-MTH", "SEC-PHY", "SEC-CHE", "SEC-BIO"],
    },
    {
      name: `Class ${grade} Computer`,
      level: 12 + i,
      stream: "Science (Computer)",
      capacity: 45,
      subjects: [...SEC_CORE, "SEC-MTH", "SEC-PHY", "SEC-CHE", "SEC-CSC"],
    },
    {
      name: `Class ${grade} Arts`,
      level: 12 + i,
      stream: "Humanities",
      capacity: 45,
      subjects: [...SEC_CORE, "SEC-GSC", "SEC-ECO", "SEC-CIV", "SEC-HIS", "SEC-GEO"],
    },
  ]);

const intermediateGroups: { label: string; stream: string; subjects: string[] }[] = [
  {
    label: "FSc Pre-Medical",
    stream: "Pre-Medical",
    subjects: [...INT_CORE, "INT-PHY", "INT-CHE", "INT-BIO"],
  },
  {
    label: "FSc Pre-Engineering",
    stream: "Pre-Engineering",
    subjects: [...INT_CORE, "INT-PHY", "INT-CHE", "INT-MTH"],
  },
  {
    label: "ICS",
    stream: "Computer Science",
    subjects: [...INT_CORE, "INT-MTH", "INT-CSC", "INT-PHY", "INT-STA"],
  },
  {
    label: "I.Com",
    stream: "Commerce",
    subjects: [...INT_CORE, "INT-ACC", "INT-ECO", "INT-BUS", "INT-COM", "INT-STA"],
  },
  {
    label: "FA General",
    stream: "Arts",
    subjects: [...INT_CORE, "INT-EDU", "INT-CIV", "INT-ISH", "INT-SOC", "INT-PSY"],
  },
];

const intermediateClasses = (): CurriculumClass[] =>
  intermediateGroups.flatMap((group) =>
    ["Part I", "Part II"].map((part, i) => ({
      name: `${group.label} ${part}`,
      level: 14 + i,
      stream: group.stream,
      capacity: 60,
      subjects: group.subjects,
    }))
  );

/** Degree programmes: eight semesters of core courses each. */
const programmes: { label: string; stream: string; semesters: string[][] }[] = [
  {
    label: "BSCS",
    stream: "BS Computer Science",
    semesters: [
      ["CS-101", "CS-102", "GEN-ENG101", "GEN-MTH101", "GEN-ISL101"],
      ["CS-103", "CS-104", "GEN-MTH102", "GEN-ENG102", "GEN-PST101"],
      ["CS-201", "CS-202", "GEN-STA101", "GEN-PHY101", "GEN-ECO101"],
      ["CS-203", "CS-204", "CS-205", "CS-206", "GEN-PSY101"],
      ["CS-301", "CS-302", "CS-303", "CS-304"],
      ["CS-305", "CS-306", "CS-307", "CS-308"],
      ["CS-401", "CS-402", "CS-403", "CS-406"],
      ["CS-404", "CS-405", "GEN-SOC101"],
    ],
  },
  {
    label: "BBA",
    stream: "BS Business Administration",
    semesters: [
      ["BA-101", "BA-102", "BA-103", "GEN-ENG101", "GEN-ISL101"],
      ["BA-104", "BA-105", "BA-106", "GEN-ENG102", "GEN-PST101"],
      ["BA-201", "BA-202", "BA-203", "BA-204", "GEN-STA101"],
      ["BA-205", "BA-206", "BA-207", "BA-305", "GEN-PSY101"],
      ["BA-301", "BA-302", "BA-303", "BA-304"],
      ["BA-306", "BA-307", "BA-403", "GEN-SOC101"],
      ["BA-401", "BA-402", "BA-404", "BA-405"],
      ["BA-406", "BA-403", "GEN-ECO101"],
    ],
  },
  {
    label: "BS English",
    stream: "BS English Literature",
    semesters: [
      ["EN-101", "EN-102", "GEN-ENG101", "GEN-ISL101", "GEN-SOC101"],
      ["EN-103", "EN-104", "GEN-ENG102", "GEN-PST101", "GEN-PSY101"],
      ["EN-201", "EN-202", "EN-203", "GEN-ECO101"],
      ["EN-204", "EN-205", "EN-206", "GEN-STA101"],
      ["EN-301", "EN-302", "EN-304"],
      ["EN-303", "EN-305", "EN-306"],
      ["EN-401", "EN-303", "EN-305"],
      ["EN-402", "EN-401"],
    ],
  },
];

const undergraduateClasses = (): CurriculumClass[] =>
  programmes.flatMap((programme) =>
    programme.semesters.map((subjects, i) => ({
      name: `${programme.label} Semester ${i + 1}`,
      level: 16 + i,
      stream: programme.stream,
      capacity: 50,
      subjects: [...new Set(subjects)],
    }))
  );

const postgraduateProgrammes: { label: string; stream: string; semesters: string[][] }[] = [
  {
    label: "MS Computer Science",
    stream: "MS Computer Science",
    semesters: [
      ["MS-501", "MS-502", "MS-504"],
      ["MS-503", "MS-505", "MS-506"],
      ["MS-507"],
      ["MS-508"],
    ],
  },
  {
    label: "MBA",
    stream: "Master of Business Administration",
    semesters: [
      ["MB-501", "MB-504", "MB-506"],
      ["MB-502", "MB-503", "MB-505"],
      ["MB-507", "MB-505"],
      ["MB-507", "MB-506"],
    ],
  },
];

const postgraduateClasses = (): CurriculumClass[] =>
  postgraduateProgrammes.flatMap((programme) =>
    programme.semesters.map((subjects, i) => ({
      name: `${programme.label} Semester ${i + 1}`,
      level: 24 + i,
      stream: programme.stream,
      capacity: 35,
      subjects: [...new Set(subjects)],
    }))
  );

export const CURRICULUM: CurriculumStage[] = [
  {
    key: "pre-primary",
    label: "Pre-Primary",
    note: "Pre-Nursery to Prep — readiness and play based learning",
    classes: [
      {
        name: "Pre-Nursery",
        level: 1,
        capacity: 25,
        subjects: ["PRE-ENG", "PRE-URD", "PRE-MTH", "PRE-RHY", "PRE-ART", "PRE-PLY"],
      },
      {
        name: "Nursery",
        level: 2,
        capacity: 25,
        subjects: ["PRE-ENG", "PRE-URD", "PRE-MTH", "PRE-ISL", "PRE-GK", "PRE-RHY", "PRE-ART", "PRE-PLY"],
      },
      {
        name: "Prep (KG)",
        level: 3,
        capacity: 30,
        subjects: ["PRE-ENG", "PRE-URD", "PRE-MTH", "PRE-ISL", "PRE-GK", "PRE-ART", "PRE-PLY"],
      },
    ],
  },
  {
    key: "primary",
    label: "Primary",
    note: "Class 1 to Class 5",
    classes: [1, 2, 3, 4, 5].map((grade) => ({
      name: `Class ${grade}`,
      level: 3 + grade,
      capacity: 40,
      subjects:
        grade <= 3
          ? ["PRI-ENG", "PRI-URD", "PRI-MTH", "PRI-SCI", "PRI-ISL", "PRI-QUR", "PRI-ART", "PRI-PET"]
          : [
              "PRI-ENG",
              "PRI-URD",
              "PRI-MTH",
              "PRI-SCI",
              "PRI-ISL",
              "PRI-QUR",
              "PRI-SST",
              "PRI-CMP",
              "PRI-ART",
              "PRI-PET",
            ],
    })),
  },
  {
    key: "middle",
    label: "Middle",
    note: "Class 6 to Class 8",
    classes: [6, 7, 8].map((grade) => ({
      name: `Class ${grade}`,
      level: 3 + grade,
      capacity: 40,
      subjects: [
        "MID-ENG",
        "MID-URD",
        "MID-MTH",
        "MID-SCI",
        "MID-ISL",
        "MID-PST",
        "MID-CMP",
        "MID-ARB",
        "MID-ART",
        "MID-PET",
      ],
    })),
  },
  {
    key: "secondary",
    label: "Secondary (Matric)",
    note: "Class 9 & 10 — Science, Computer and Arts groups",
    classes: secondaryClasses(),
  },
  {
    key: "intermediate",
    label: "Intermediate (College)",
    note: "FSc, ICS, I.Com and FA — Part I & II",
    classes: intermediateClasses(),
  },
  {
    key: "undergraduate",
    label: "Undergraduate (University)",
    note: "BSCS, BBA and BS English — eight semesters each",
    classes: undergraduateClasses(),
  },
  {
    key: "postgraduate",
    label: "Postgraduate",
    note: "MS Computer Science and MBA — four semesters each",
    classes: postgraduateClasses(),
  },
];

export const STAGE_LABELS: Record<StageKey, string> = {
  "pre-primary": "Pre-Primary",
  primary: "Primary",
  middle: "Middle",
  secondary: "Secondary (Matric)",
  intermediate: "Intermediate (College)",
  undergraduate: "Undergraduate",
  postgraduate: "Postgraduate",
};

/** Summary used by the Curriculum Library screen. */
export function curriculumSummary() {
  return CURRICULUM.map((stage) => {
    const codes = new Set(stage.classes.flatMap((c) => c.subjects));
    return {
      key: stage.key,
      label: stage.label,
      note: stage.note,
      classes: stage.classes.length,
      subjects: codes.size,
      sample: stage.classes.slice(0, 4).map((c) => c.name),
    };
  });
}

/** "Islamiat", "ISLAMIAT " and "Islamiat." are the same subject. */
export const subjectKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

/** A level-free code: PRI-ENG → ENG, GEN-PST101 → PST. */
export const plainCode = (code: string) =>
  code.toUpperCase().replace(/^(PRE|PRI|MID|SEC|INT|GEN|CS|BA|MB|MS|EN)-/, "").replace(/\d+$/, "") || code.toUpperCase();

/**
 * One subject per name: English is taught from primary to intermediate but is one subject
 * with one code. Each name gets its level-free code (ENG, ISL…) unless another name already
 * has it, in which case it keeps its own first code. `codeFor` maps every curriculum code
 * to the code of its single subject.
 */
export function canonicalSubjects() {
  const groups = new Map<string, CurriculumSubject[]>();
  for (const s of CURRICULUM_SUBJECTS) {
    const key = subjectKey(s.name);
    groups.set(key, [...(groups.get(key) || []), s]);
  }
  // Subjects taught at the most levels claim the plain code first (Mathematics gets MTH,
  // not the pre-primary "Numbers & Counting").
  const order = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
  const taken = new Set<string>();
  const chosen = new Map<string, string>();
  for (const [key, list] of order) {
    const plain = plainCode(list[0].code);
    const code = taken.has(plain) ? list[0].code : plain;
    taken.add(code);
    chosen.set(key, code);
  }
  const codeFor = new Map<string, string>();
  const subjects: CurriculumSubject[] = [];
  for (const [key, list] of groups) {
    const code = chosen.get(key)!;
    subjects.push({ ...list[0], code });
    for (const s of list) codeFor.set(s.code, code);
  }
  return { subjects, codeFor };
}

/* ══ Syllabus knowledge (used by the assistant and Academics) ══ */

/**
 * Built-in curriculum knowledge (Pakistan national-curriculum style) used by the assistant and
 * the Academics page to draft syllabi, lesson plans, papers and topic explanations — no
 * outside AI. Each unit is written as "Title | key idea | topic; topic; topic".
 * It is a starting point: schools edit the generated syllabus and add their own questions.
 */

export type Band = "pre-primary" | "primary" | "middle" | "secondary" | "intermediate";
export type Family = "english" | "urdu" | "math" | "science" | "physics" | "chemistry" | "biology" | "islamiat" | "social" | "computer" | "general";
/**
 * A compact, reviewable unit of the school starter knowledge base.  `note` is
 * deliberately short: it is safe to show to a child as a first explanation,
 * but is not presented as a substitute for the teacher's approved textbook.
 */
export type KbUnit = { title: string; idea: string; topics: string[]; note?: string };

const U = (rows: string[]): KbUnit[] =>
  rows.map((r) => {
    const [title, idea, topics, note] = r.split("|").map((s) => s.trim());
    return { title, idea, topics: topics.split(";").map((t) => t.trim()).filter(Boolean), note: note || undefined };
  });

export const KB: Partial<Record<Family, Partial<Record<Band, KbUnit[]>>>> = {
  english: {
    "pre-primary": U([
      "Alphabet A–Z | Every letter has a shape, a name and a sound. | capital letters; small letters; letter sounds (phonics); tracing",
      "My first words | Letters join to make words we use every day. | three-letter words; picture words; colours; animals",
      "Rhymes and stories | Listening to rhymes builds words and confidence. | nursery rhymes; story listening; answering simple questions",
      "Speaking politely | We greet and ask using polite words. | greetings; please and thank you; introducing myself",
    ]),
    primary: U([
      "Reading comprehension | Read carefully, find the main idea and answer in full sentences. | reading a passage; main idea; answering questions; new words",
      "Nouns and pronouns | Nouns name things; pronouns stand in place of nouns. | common and proper nouns; singular and plural; gender; pronouns",
      "Verbs and tenses | A verb shows action; tense shows when it happens. | action verbs; present tense; past tense; future tense",
      "Adjectives and adverbs | Adjectives describe nouns; adverbs describe verbs. | describing words; degrees of comparison; adverbs of manner",
      "Sentences | A sentence has a subject and a predicate and ends with a mark. | types of sentences; punctuation; capital letters; word order",
      "Prepositions and conjunctions | Small words show place, time and join ideas. | in on under; and but because; articles a an the",
      "Writing skills | Good writing is planned, clear and in paragraphs. | paragraph writing; story writing; letter and application; picture description",
      "Vocabulary | Knowing word meanings helps reading and writing. | synonyms and antonyms; spellings; dictionary use; homophones",
    ]),
    middle: U([
      "Reading and inference | Good readers read between the lines and support answers with evidence. | comprehension; inference; summary writing; theme",
      "Parts of speech review | Each word in a sentence has a job. | nouns; pronouns; verbs; modifiers; prepositions; conjunctions",
      "Tenses in depth | Twelve tenses show time and aspect of an action. | simple; continuous; perfect; perfect continuous",
      "Active and passive voice | Voice shows whether the subject acts or is acted upon. | changing voice; uses of passive",
      "Direct and indirect speech | Reported speech changes pronouns, tense and time words. | reporting statements; questions; commands",
      "Composition | Essays, letters and stories need structure and linking words. | essay; formal letter; application; dialogue; story",
      "Poetry | Poems use rhythm, imagery and figures of speech. | stanza; rhyme scheme; simile and metaphor; central idea",
      "Vocabulary building | Context and word-building help us learn new words. | prefixes and suffixes; idioms; phrasal verbs; one-word substitutes",
    ]),
    secondary: U([
      "Prose lessons | Understand the author's message, characters and key vocabulary. | lesson summary; question answers; vocabulary; author's message",
      "Poetry appreciation | Explain a stanza with reference to the context and the poet's tone. | explanation with reference; central idea; figures of speech",
      "Grammar | Accurate grammar makes writing clear. | tenses; voice; narration; articles and prepositions; sentence correction",
      "Translation | Translate meaning, not word for word. | Urdu to English; idiomatic translation",
      "Letters and applications | Formal writing follows a fixed format. | application to principal; letter to friend; letter to editor",
      "Essay writing | An essay has an introduction, body paragraphs and a conclusion. | descriptive essay; argumentative essay; outline",
      "Story and dialogue | Stories need a moral; dialogues need natural turns. | story with moral; dialogue writing",
      "Comprehension and summary | Find key points and write them briefly in your own words. | unseen passage; précis; summary",
    ]),
    intermediate: U([
      "Short stories and plays | Literature reflects human nature and society. | plot; characters; theme; critical questions",
      "Poems | Poetry is analysed through theme, imagery and diction. | theme; imagery; critical appreciation",
      "Novel / drama | Long texts are studied by chapters, characters and conflict. | character sketch; plot summary; conflict",
      "Grammar and usage | Advanced usage avoids common errors. | correction; punctuation; clauses",
      "Writing | Clear arguments use evidence and good structure. | essay; letter; report; précis; translation",
    ]),
  },
  urdu: {
    "pre-primary": U([
      "Huroof aur awazein | Bachay harf ko pehchante, bolte aur trace karte hain. | alif bay pay; harf ki awaz; tasveer se harf milana; tracing | Roz 3 se 5 harf tasveer, awaaz aur pencil practice ke sath karwayein.",
      "Mere pehle alfaaz | Asaan alfaaz cheezon, logon aur rangon ke naam batate hain. | ammi; abu; kitab; rang; janwar | Har lafz ko tasveer aur rozmarra ki cheez se jor kar bolne ki practice karwayein.",
      "Sunna aur bolna | Kahani aur nazm se bachay apni baat kehna seekhte hain. | salam; apna naam; choti nazm; sawal ka jawab | Bachay ko mukammal jumla bolne ka mauqa dein, sirf ratta na karwayein.",
    ]),
    primary: U([
      "Huroof-e-tahajji | Har harf ki shakal aur awaz hoti hai. | huroof; jor tor; aerab",
      "Alfaz aur jumlay | Alfaz mil kar jumla bantay hain. | asaan alfaz; jumla banana; mutazad alfaz",
      "Qawaid | Ism, fail aur sift jumlay ke hissay hain. | ism; fail; sift; wahid jama; muzakkar moannas",
      "Kahani aur nazm | Kahani se sabaq milta hai, nazm mein lay hoti hai. | kahani; nazm yaad karna; markazi khayal",
      "Insha | Saaf aur mukhtasar likhna. | darkhwast; khat; mazmoon; tasveer ki kahani",
    ]),
    middle: U([
      "Nasr ke asbaq | Sabaq ka khulasa aur mushkil alfaz. | khulasa; sawal jawab; mushkil alfaz ke maani",
      "Nazm aur ghazal | Shair ka paigham samajhna. | tashreeh; markazi khayal; shair ka taaruf",
      "Qawaid | Durust qawaid se durust Urdu. | ism ki iqsam; fail ki iqsam; zamana; muhavray",
      "Insha pardazi | Mazmoon aur khatoot ka tareeqa. | mazmoon; khat; darkhwast; kahani; mukalma",
    ]),
    secondary: U([
      "Nasr | Mazameen aur afsanon ka khulasa aur tanqeedi jaiza. | khulasa; sawal jawab; musannif ka taaruf",
      "Hissa-e-nazm | Ashaar ki tashreeh hawala-e-matan ke sath. | tashreeh; markazi khayal; sanaat",
      "Qawaid | Muhavray, zarb-ul-amsal aur durusti. | muhavray; zarb-ul-amsal; jumlon ki durusti",
      "Insha | Khat, darkhwast, mazmoon aur kahani. | khat; darkhwast; mazmoon; kahani; mukalma; khulasa",
    ]),
    intermediate: U([
      "Adab ka mutala | Nasr aur shairi apne daur, insaan aur muashray ko samajhne ka zariya hain. | markazi khayal; khulasa; tanqeedi sawal; musannif ka taaruf | Har jawab mein matan se daleel aur apne alfaaz shamil karein.",
      "Nazm, ghazal aur tashreeh | Shaairi mein lafz, lehja aur san'at mil kar maani paida karte hain. | tashreeh; hawala-e-matan; radif qafia; san'at | Tashreeh mein pehle sher ka seedha maani, phir paigham likhein.",
      "Qawaid aur tahreer | Moassar tahreer saaf soch aur durust zabaan ka nateeja hoti hai. | jumlay ki durusti; muhavra; khulasa; mazmoon; report | Draft likhein, phir spelling aur jumlon ki durusti check karein.",
    ]),
  },
  math: {
    "pre-primary": U([
      "Numbers 1–20 | Counting tells how many. | counting objects; writing numbers; before and after",
      "Shapes and colours | Things around us have shapes. | circle; square; triangle; rectangle",
      "Comparing | We can compare size and quantity. | big and small; more and less; long and short",
      "Simple addition | Putting together makes more. | adding with objects; adding on fingers",
    ]),
    primary: U([
      "Numbers and place value | The place of a digit decides its value. | reading and writing numbers up to {range}; place value; ordering; rounding",
      "Addition and subtraction | Add to combine, subtract to take away or find the difference. | carrying; borrowing; word problems",
      "Multiplication | Multiplication is repeated addition. | tables; multiplying by 1 and 2 digits; word problems",
      "Division | Division shares equally or makes equal groups. | long division; remainders; word problems",
      "HCF and LCM | HCF is the biggest common factor; LCM is the smallest common multiple. | factors; multiples; prime numbers; HCF; LCM",
      "Fractions | A fraction is a part of a whole. | proper and improper fractions; equivalent fractions; adding and subtracting fractions",
      "Decimals and percentages | Decimals and percentages are other ways to write fractions. | decimal place value; operations; percentage",
      "Measurement | We measure length, mass, capacity and time with units. | metre and centimetre; kilogram; litre; time and calendar",
      "Geometry | Lines and angles make shapes. | lines; angles; triangles; quadrilaterals; circles",
      "Perimeter and area | Perimeter is the boundary; area is the surface inside. | perimeter of square and rectangle; area of square and rectangle",
      "Data handling | Data is organised in tables and graphs. | tally marks; bar graph; pictograph",
    ]),
    middle: U([
      "Sets | A set is a well-defined collection. | types of sets; union; intersection; Venn diagrams",
      "Rational numbers | Rational numbers can be written as p/q. | operations; number line; properties",
      "Exponents and square roots | Exponents show repeated multiplication. | laws of exponents; squares and square roots; cubes",
      "Ratio, proportion and percentage | Ratios compare quantities; proportions are equal ratios. | direct and inverse proportion; percentage; profit and loss; zakat",
      "Algebraic expressions | Letters stand for unknown numbers. | terms; addition and subtraction; multiplication; identities",
      "Linear equations | An equation stays balanced when we do the same to both sides. | solving equations; word problems",
      "Geometry | Angles, triangles and constructions follow exact rules. | angles; congruent triangles; constructions; Pythagoras theorem",
      "Perimeter, area and volume | Formulas measure 2D and 3D shapes. | circle; trapezium; cube and cuboid; cylinder",
      "Information handling | Statistics summarises data. | frequency table; mean median mode; pie chart",
    ]),
    secondary: U([
      "Matrices and determinants | A matrix is a rectangular array of numbers. | types of matrices; addition and multiplication; determinant; inverse",
      "Real and complex numbers | Real numbers include rational and irrational numbers. | properties; radicals; complex numbers",
      "Logarithms | A logarithm is the power to which a base is raised. | laws of logarithms; scientific notation; common logarithms",
      "Algebraic expressions and factorisation | Factorisation writes an expression as a product. | formulas; factorisation; HCF and LCM of expressions",
      "Linear equations and inequalities | Solutions make equations true. | linear equations; inequalities; graphs",
      "Quadratic equations | A quadratic has the form ax² + bx + c = 0. | factorisation; completing the square; quadratic formula",
      "Geometry theorems | Theorems are proved step by step. | parallelograms; triangles; circles; chords and tangents",
      "Coordinate geometry | Points and lines can be described with coordinates. | distance formula; midpoint; collinear points",
      "Trigonometry | Ratios of sides relate to angles. | trigonometric ratios; identities; heights and distances",
      "Statistics | Data can be summarised and compared. | frequency distribution; measures of central tendency; dispersion",
    ]),
    intermediate: U([
      "Functions and limits | A function maps each input to one output. | functions; limits; continuity",
      "Differentiation | The derivative is the rate of change. | rules of differentiation; applications; maxima and minima",
      "Integration | Integration finds area and reverses differentiation. | indefinite integrals; definite integrals; area under curve",
      "Analytical geometry | Lines and conic sections have equations. | straight line; circle; parabola",
      "Vectors | A vector has size and direction. | vector algebra; dot and cross product",
      "Sequences and series | Patterns of numbers follow rules. | arithmetic; geometric; binomial theorem",
    ]),
  },
  science: {
    "pre-primary": U([
      "My body | Our body has parts that help us. | body parts; five senses; keeping clean",
      "Plants and animals | Living things need food and water. | plants; pet animals; wild animals",
      "Weather | Weather changes every day. | sunny; rainy; cold and hot",
    ]),
    primary: U([
      "Living and non-living things | Living things grow, breathe, eat and reproduce. | characteristics of life; plants; animals",
      "Plants | Plants make their own food using sunlight. | parts of a plant; photosynthesis; germination",
      "Animals | Animals are grouped by their features. | vertebrates and invertebrates; habitats; food chains",
      "Human body | Organ systems work together to keep us alive. | digestive system; respiratory system; skeleton; health and hygiene",
      "Matter | Matter takes up space and has mass. | solids, liquids and gases; changes of state; mixtures",
      "Force and motion | A force is a push or a pull. | friction; gravity; simple machines",
      "Energy | Energy makes things happen and changes form. | heat; light; sound; electricity",
      "Earth and space | The Earth moves around the Sun. | day and night; seasons; solar system; the moon",
      "Our environment | We must protect air, water and land. | pollution; recycling; conservation",
    ]),
    middle: U([
      "Cells and organisms | The cell is the basic unit of life. | plant and animal cells; tissues; organs",
      "Human organ systems | Systems like digestion and circulation keep the body working. | digestion; circulation; respiration; excretion",
      "Plants: nutrition and transport | Plants make food by photosynthesis and transport water through xylem. | photosynthesis; respiration; transpiration",
      "Matter and chemical change | Elements combine to form compounds. | elements, compounds and mixtures; physical and chemical changes; acids and bases",
      "Forces and pressure | Pressure is force per unit area. | turning effect; pressure; density",
      "Heat and temperature | Heat flows from hot to cold. | conduction; convection; radiation; thermometers",
      "Light and sound | Light travels in straight lines; sound needs a medium. | reflection; refraction; sound waves",
      "Electricity and magnetism | Current flows in a complete circuit. | circuits; conductors; magnets; electromagnets",
      "Space and technology | Technology helps us explore space. | solar system; satellites; uses of technology",
    ]),
    secondary: U([
      "Scientific inquiry | Science tests ideas using fair evidence. | observation; hypothesis; variables; data; conclusion | Change only one variable in a fair test and record what you observe.",
      "Life and environment | Organisms depend on one another and on their environment. | ecosystems; food webs; adaptation; conservation | Use a local example to explain how pollution changes a food web.",
      "Matter and energy | Matter changes state and energy transfers between objects. | particles; physical change; heat transfer; energy resources | Distinguish a reversible physical change from a new substance being formed.",
      "Science in daily life | Science supports health, technology and responsible decisions. | medicines; renewable energy; waste; safety | Ask: what is the evidence, what is the risk, and what is the fair conclusion?",
    ]),
    intermediate: U([
      "Scientific literacy | Strong scientific answers connect evidence, models and limitations. | claims and evidence; data interpretation; sources of error; ethics | State the conclusion only to the extent the evidence supports it.",
      "Applied science | Scientific principles solve real problems in health, food, energy and climate. | biotechnology; energy choices; public health; sustainability | Compare benefits, risks and costs before recommending a solution.",
    ]),
  },
  physics: {
    secondary: U([
      "Physical quantities and measurement | Physics measures quantities with standard SI units. | base and derived units; prefixes; vernier calipers; screw gauge",
      "Kinematics | Motion is described by distance, speed and acceleration. | scalars and vectors; equations of motion; graphs",
      "Dynamics | Newton's laws explain how forces change motion. | Newton's laws; momentum; friction",
      "Turning effect of forces | A force can rotate a body. | torque; centre of gravity; equilibrium",
      "Gravitation | Every mass attracts every other mass. | law of gravitation; mass of earth; satellites",
      "Work, energy and power | Energy is the ability to do work. | work; kinetic and potential energy; power; efficiency",
      "Properties of matter | Matter can be solid, liquid or gas with different properties. | kinetic model; density; pressure; elasticity",
      "Thermal physics | Heat changes temperature and state. | specific heat; latent heat; thermal expansion",
      "Waves and sound | Waves carry energy without carrying matter. | wave motion; sound; echo",
      "Light | Light reflects and refracts. | mirrors; lenses; optical instruments",
      "Electricity | Current, voltage and resistance follow Ohm's law. | electric charge; current; Ohm's law; circuits; electrical power",
      "Electromagnetism and electronics | Moving charges make magnetic fields. | magnetic effect; motors; generators; transformers; logic gates",
    ]),
    intermediate: U([
      "Vectors and equilibrium | Forces add as vectors. | vector addition; torque; equilibrium",
      "Motion and force | Newton's laws describe motion in one and two dimensions. | projectile motion; momentum; collisions",
      "Work, energy and circular motion | Energy is conserved. | work-energy theorem; circular motion",
      "Oscillations and waves | Simple harmonic motion repeats itself. | SHM; waves; Doppler effect",
      "Electrostatics and current | Charges create fields and potentials. | Coulomb's law; capacitors; current electricity",
      "Modern physics | Light and matter show quantum behaviour. | photoelectric effect; atomic spectra; nuclear physics",
    ]),
  },
  chemistry: {
    secondary: U([
      "Fundamentals of chemistry | Matter is made of atoms and molecules. | branches; elements and compounds; mole concept",
      "Structure of atoms | Atoms have protons, neutrons and electrons arranged in shells. | atomic models; electronic configuration; isotopes",
      "Periodic table | Elements are arranged by atomic number. | groups and periods; periodic trends",
      "Chemical bonding | Atoms bond to become stable. | ionic bond; covalent bond; metallic bond",
      "Physical states of matter | Particles behave differently in solids, liquids and gases. | gas laws; liquids; solids",
      "Solutions | A solution is a homogeneous mixture. | concentration; solubility; colloids",
      "Electrochemistry | Chemical reactions can produce or use electricity. | oxidation and reduction; electrolysis; cells",
      "Chemical equilibrium and acids | Reactions can reach balance. | equilibrium; acids, bases and salts; pH",
      "Organic chemistry | Carbon forms many compounds. | hydrocarbons; functional groups",
      "Environmental chemistry | Human activity affects air and water. | atmosphere; water pollution",
    ]),
  },
  biology: {
    secondary: U([
      "Introduction to biology | Biology studies living things at many levels. | branches; levels of organisation",
      "Solving a biological problem | Scientists use the scientific method. | observation; hypothesis; experiment",
      "Biodiversity | Living things are classified into groups. | classification; five kingdoms; conservation",
      "Cells and tissues | Cells have organelles that do special jobs. | cell structure; cell division; tissues",
      "Enzymes and bioenergetics | Enzymes speed up reactions; energy is released by respiration. | enzymes; photosynthesis; respiration",
      "Nutrition | Organisms obtain and use food. | plant nutrition; human digestive system; balanced diet",
      "Transport | Materials are carried around the body. | transport in plants; blood; heart; blood vessels",
      "Gaseous exchange and homeostasis | The body keeps a steady internal state. | breathing; kidneys; temperature control",
      "Coordination and support | Nerves and hormones control the body. | nervous system; hormones; skeleton and muscles",
      "Reproduction and inheritance | Traits are passed on through genes. | reproduction; chromosomes; genetics",
    ]),
  },
  islamiat: {
    "pre-primary": U([
      "Allah se muhabbat | Allah ne hamein aur duniya ko paida kiya. | Bismillah; shukr; Allah ki nematein | Bachay ko mohabbat aur shukr ke alfaaz rozmarra misaalon se samjhayen.",
      "Safai aur adaab | Safai aur achay adaab Muslim ki pehchan hain. | salam; safai; walidain ka adab; sharing | Har concept ko ek choti daily habit se jorein.",
      "Dua aur namaz ki tayari | Dua Allah se baat karna hai aur namaz ibadat hai. | choti duain; wudu ki pehchan; masjid ka adab | Yaad karwane se pehle maani ko asaan zaban mein samjhayen.",
    ]),
    primary: U([
      "Quran-e-Pak | The Quran is the word of Allah revealed to the Prophet ﷺ. | short surahs; manners of reading; meaning",
      "Iman-o-ibadaat | Belief and worship are the basis of Islam. | kalimas; tawheed; salah; wudu",
      "Seerat-un-Nabi ﷺ | The Prophet's ﷺ life is our best example. | birth and childhood; truthfulness; kindness",
      "Akhlaq-o-adaab | Good manners please Allah and people. | respect for parents; honesty; cleanliness",
      "Mashahir-e-Islam | Great Muslims are our role models. | khulafa-e-rashideen; companions",
    ]),
    middle: U([
      "Quran-e-Majeed | Understanding the Quran guides our life. | selected surahs and translation; tajweed",
      "Iman-o-ibadaat | Pillars of Islam shape a Muslim's life. | pillars of Islam; salah; sawm; zakat; hajj",
      "Seerat-e-Tayyaba ﷺ | Events of Makkah and Madinah teach patience and leadership. | hijrah; battles; treaty of Hudaybiyyah",
      "Akhlaq-o-adaab | Islam teaches justice and kindness to all. | rights of neighbours; patience; forgiveness",
      "Hadith | Ahadith explain the Quran. | selected ahadith; meaning and lessons",
    ]),
    secondary: U([
      "Quran: selected surahs | Study translation and lessons of selected surahs. | translation; explanation; lessons",
      "Ahadith | Ahadith guide daily life. | selected ahadith; explanation",
      "Ibadaat | Worship builds discipline and community. | salah; zakat; hajj; jihad",
      "Seerat and Islamic history | The Prophet's ﷺ life and the rightly guided caliphs. | life in Makkah; life in Madinah; khulafa-e-rashideen",
      "Akhlaq and Islamic society | Islam builds a fair and caring society. | rights of people; social justice; moral values",
    ]),
    intermediate: U([
      "Quran aur Hadith ka paigham | Quran aur Sunnah insan ki fardi aur ijtimai zindagi ki rehnumai karte hain. | intikhab surah; ahadith; tadabbur; amal | Jawab mein tarjuma, paigham aur aaj ki zindagi se rabt likhein.",
      "Islamic social system | Islam insaf, amanat aur huqooq-ul-ibad par mabni muashra deta hai. | family; economy; justice; human dignity | Kisi maslay ko Islam ke akhlaqi usool se analyse karein.",
    ]),
  },
  social: {
    "pre-primary": U([
      "Main aur mera ghar | Bachay apni pehchan aur ghar ke logon ko samajhte hain. | apna naam; family; ghar ke kam; sharing | Tasveer aur role-play se family members aur unki madad samjhayen.",
      "Mera school | School mein hum mil jul kar seekhte aur safe rehte hain. | teacher; class rules; friends; cleanliness | Rules ko 3 ya 4 positive, asaan jumlon mein rakhein.",
      "Mera mulk | Pakistan hamara mulk hai aur hum is ki izzat karte hain. | Pakistan; jhanda; national day; different cultures | Symbols ka naam, rang aur respect practical activity se sikhayen.",
    ]),
    primary: U([
      "Me and my family | Families take care of each other. | family members; home; neighbours",
      "My school and community | Communities work together. | school rules; community helpers; public places",
      "Our country Pakistan | Pakistan has provinces, cities and a rich culture. | provinces; national symbols; map of Pakistan",
      "Maps and globe | Maps show places on the Earth. | directions; map reading; continents and oceans",
      "History of Pakistan | Pakistan was created on 14 August 1947. | Quaid-e-Azam; Allama Iqbal; independence",
      "Government and citizenship | Good citizens follow laws and help others. | rights and duties; local government",
      "Resources | Natural resources must be used carefully. | water; forests; minerals; agriculture",
    ]),
    middle: U([
      "Geography of Pakistan | Pakistan's location, landforms and climate shape life. | location; mountains, plateaus and plains; climate",
      "History | The Muslims of the subcontinent struggled for a homeland. | Mughal empire; British rule; Pakistan movement",
      "Government | Pakistan has a parliamentary system. | constitution; parliament; judiciary",
      "Economy | Agriculture, industry and trade make up the economy. | agriculture; industry; trade; transport",
      "Population and culture | People of Pakistan share many cultures. | population; languages; festivals",
      "World and Pakistan | Pakistan has relations with other countries. | Muslim world; UNO; neighbours",
    ]),
    secondary: U([
      "Ideological basis of Pakistan | Two-nation theory is the basis of Pakistan. | ideology; two-nation theory; Allama Iqbal; Quaid-e-Azam",
      "Making of Pakistan | The struggle from 1857 to 1947. | Aligarh movement; Muslim League; Lahore Resolution; partition",
      "Land and environment | Physical features and climate of Pakistan. | landforms; climate; natural hazards",
      "History of Pakistan | Early problems and constitutional development. | early problems; constitutions; governments",
      "Economy of Pakistan | Resources and development. | agriculture; industry; minerals; trade",
      "Population, society and culture | Diversity of Pakistani society. | population; education; culture",
      "Pakistan and the world | Foreign policy and international relations. | foreign policy; relations with neighbours",
    ]),
    intermediate: U([
      "Pakistan: state and society | Institutions, citizens and law shape national life. | constitution; federalism; citizenship; rule of law | Kisi issue par facts, constitutional principle aur responsible civic action alag alag likhein.",
      "Pakistan economy and development | Development needs people, resources, institutions and sustainable choices. | human development; budget; trade; population; climate | Data ko trend, cause and possible policy response ke sath explain karein.",
      "World affairs | Countries cooperate and disagree through institutions and diplomacy. | UN; regional cooperation; conflict resolution; global goals | Har source ka author, date aur evidence check karein.",
    ]),
  },
  computer: {
    "pre-primary": U([
      "Digital discovery | A computer is a tool we use carefully with an adult. | screen; keyboard; mouse or touch; listening to instructions | Short supervised practice, safe posture and screen breaks are essential.",
      "Patterns and steps | Coding starts with giving clear steps in the right order. | sequence; arrows; pattern; debug | Use floor games before screens: give steps to reach a picture.",
      "Digital safety | We ask a trusted adult before using a device or sharing anything. | trusted adult; kind words; no personal details | Teach one simple rule: stop, close it, and tell an adult.",
    ]),
    primary: U([
      "Introduction to computers | A computer takes input, processes it and gives output. | parts of a computer; uses; input and output devices",
      "Using the computer | Safe and correct use of the mouse and keyboard. | mouse; keyboard; starting and shutting down",
      "Paint and drawing | Drawing programs let us create pictures. | paint tools; colours; saving a file",
      "Typing and documents | Word processors help us write. | typing; formatting; saving and printing",
      "Internet safety | Use the internet safely and politely. | browsing; online safety; passwords",
    ]),
    middle: U([
      "Computer system | Hardware and software work together. | hardware; software; memory; storage",
      "Operating systems and files | The operating system manages the computer. | files and folders; windows; settings",
      "Office applications | Documents, spreadsheets and slides are everyday tools. | word processing; spreadsheets; presentations",
      "Internet and email | The internet connects computers worldwide. | browsers; search; email; cyber safety",
      "Introduction to programming | Programs are step-by-step instructions. | algorithms; flowcharts; Scratch / Python basics",
    ]),
    secondary: U([
      "Fundamentals of computer | Computers process data into information. | computer system; number systems; data representation",
      "Problem solving | Algorithms and flowcharts plan a solution. | algorithm; flowchart; pseudo code",
      "Programming | Programs use variables, decisions and loops. | data types; input/output; if-else; loops; arrays; functions",
      "Networks and the internet | Networks share resources and information. | types of networks; topologies; protocols",
      "Databases | Databases store organised data. | tables; queries; keys",
      "Ethics and security | Use computers legally and safely. | cyber crime; data privacy; viruses",
    ]),
    intermediate: U([
      "Computational thinking | Large problems become manageable when broken into precise steps. | decomposition; abstraction; algorithms; testing | Explain the input, process, output and test cases before writing code.",
      "Programming and data | Programs manage data and automate decisions. | functions; data structures; files; databases; debugging | Test normal, boundary and invalid input cases, not only the happy path.",
      "Networks, web and security | Connected systems require reliable communication and responsible protection. | protocols; web; authentication; encryption; privacy | Never teach security as hacking: focus on authorisation, privacy and ethical use.",
    ]),
  },
  general: {
    "pre-primary": U([
      "Learning through play | Children learn by observing, talking, moving and trying. | colours; shapes; routines; questions | Use short activities, repetition and praise for effort rather than speed.",
      "My world | Everyday experiences build language, number sense and confidence. | home; school; weather; feelings | Let the child point, name, sort and explain in their own words.",
    ]),
    primary: U([
      "Introduction | Know the subject and why we learn it. | key words; basic ideas",
      "Core concepts | Build the main ideas step by step. | concepts; examples; practice",
      "Application | Use what you learnt in real life. | activities; projects",
      "Revision and assessment | Revise and check understanding. | revision; tests",
    ]),
    middle: U([
      "Study skills | Learning improves when students plan, practise and reflect. | goals; note making; retrieval practice; feedback | Study in short sessions, close the book and recall what you learned.",
      "Research and communication | Good work uses reliable sources and clear explanations. | keywords; source checks; summaries; presentation | Do not copy-paste: read, understand, then write in your own words.",
    ]),
    secondary: U([
      "Independent learning | Students prepare for examinations through planned practice. | timetable; past papers; error log; revision | Keep an error log: mistake, correct method and one new similar question.",
      "Responsible digital research | Online information must be evaluated before use. | author; date; evidence; citation; plagiarism | Cross-check important claims with an approved textbook or teacher.",
    ]),
    intermediate: U([
      "Academic readiness | Senior students connect concepts, evidence and clear argument. | analysis; evaluation; references; exam strategy | Practise explaining not just what happened, but why and with what evidence.",
      "Career and life skills | Learning supports informed education, work and citizenship choices. | communication; collaboration; financial awareness; wellbeing | Make a realistic goal, identify the next action and review progress weekly.",
    ]),
  },
};

/** Which knowledge family a subject belongs to, from its name or code. */
export function familyOf(subject: { name?: string; code?: string }): Family {
  const s = `${subject.name || ""} ${subject.code || ""}`.toLowerCase();
  if (/physic/.test(s)) return "physics";
  if (/chemist/.test(s)) return "chemistry";
  if (/biolog/.test(s)) return "biology";
  if (/english|eng\b/.test(s)) return "english";
  if (/urdu/.test(s)) return "urdu";
  if (/math|number|counting|mth/.test(s)) return "math";
  if (/islam|quran|nazra|dua|isl\b/.test(s)) return "islamiat";
  if (/social|pak.?stud|history|geograph|civics|general knowledge|\bgk\b/.test(s)) return "social";
  if (/computer|ict|coding|it\b|informat/.test(s)) return "computer";
  if (/science|sci\b/.test(s)) return "science";
  return "general";
}

/** Stage band and grade number from a class record. */
export function bandOf(cls: { name?: string; stage?: string; level?: number }): { band: Band; grade: number } {
  const n = (cls.name || "").toLowerCase();
  const num = Number((/(\d{1,2})/.exec(n) || [])[1] || 0);
  if (/nursery|prep|kg|play|montessori|pre/.test(n) || cls.stage === "pre-primary") return { band: "pre-primary", grade: 0 };
  const g = num || 0;
  if (g >= 11 || cls.stage === "intermediate") return { band: "intermediate", grade: g || 11 };
  if (g >= 9 || cls.stage === "secondary") return { band: "secondary", grade: g || 9 };
  if (g >= 6 || cls.stage === "middle") return { band: "middle", grade: g || 6 };
  return { band: "primary", grade: g || 1 };
}

const RANGE: Record<number, string> = { 1: "100", 2: "1,000", 3: "10,000", 4: "100,000", 5: "10,000,000" };

/** Units for a subject in a class, nearest band when the exact band is missing. */
export function unitsFor(family: Family, band: Band, grade: number): KbUnit[] {
  const order: Band[] = ["pre-primary", "primary", "middle", "secondary", "intermediate"];
  const fam = KB[family] || KB.general!;
  let units = fam[band];
  if (!units) {
    const i = order.indexOf(band);
    for (let d = 1; d < order.length && !units; d++) units = fam[order[i - d]] || fam[order[i + d]];
  }
  units = units || KB.general!.primary!;
  // Lower primary grades get a lighter list.
  if (band === "primary" && grade <= 2 && units.length > 7) units = units.filter((_, i) => i < 4 || i === 7 || i === 8 || i === 10);
  return units.map((u) => ({ ...u, topics: u.topics.map((t) => t.replace("{range}", RANGE[grade] || "1,000,000")) }));
}

/** Search every unit and topic for a phrase; best matches first. */
export function searchKb(query: string) {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !["what", "explain", "about", "the", "and", "kya", "hai", "samjhao", "batao", "teach", "with", "for"].includes(w));
  if (!words.length) return [];
  const hits: { family: Family; band: Band; unit: KbUnit; score: number }[] = [];
  for (const [family, bands] of Object.entries(KB) as [Family, Partial<Record<Band, KbUnit[]>>][]) {
    for (const [band, units] of Object.entries(bands) as [Band, KbUnit[]][]) {
      for (const unit of units) {
        const hay = `${unit.title} ${unit.topics.join(" ")} ${unit.idea} ${unit.note || ""}`.toLowerCase();
        const score = words.reduce((t, w) => t + (hay.includes(w) ? (unit.title.toLowerCase().includes(w) ? 3 : 1) : 0), 0);
        if (score) hits.push({ family, band, unit, score });
      }
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 5);
}
