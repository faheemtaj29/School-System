import type { EarlySubjectKey, PackLesson, PackUnit } from "./earlyYears.ts";

/**
 * Ready-made Class 6, 7 and 8 starter outlines with interactive lessons. Original wording only.
 * Adjust the units to the school's chosen board or textbook series; everything stays editable.
 */
const U = (
  title: string, idea: string, topics: string[], weeks: [number, number], objectives: string[], lesson: PackLesson, periods = 8,
): PackUnit => ({ title, idea, topics, weeks, term: weeks[0] <= 18 ? "first" : "second", objectives, periods, lesson });
type Pack = Partial<Record<EarlySubjectKey, PackUnit[]>>;

export const CLASS6_PACK: Pack = {
  english: [
    U("Reading and grammar", "Parts of speech, tenses and comprehension.", ["parts of speech", "tenses", "comprehension", "vocabulary"], [1, 18],
      ["Identify parts of speech in a sentence", "Answer questions on a passage"],
      { symbol: "📚", word: "Grammar", summary: "Parts of speech and tenses.", cards: [["noun", "name of a person, place or thing"], ["verb", "an action or state"], ["adverb", "tells how, when or where"]], quiz: ["Which word is a verb?", ["jump", "table", "blue"], "jump"], memory: true }),
    U("Writing skills", "Paragraphs, letters, stories and summaries.", ["paragraph writing", "formal and informal letters", "story writing", "summary"], [19, 36],
      ["Write a paragraph with a topic sentence", "Write a formal letter"],
      { symbol: "✍️", word: "Write", summary: "Paragraphs and letters.", cards: [["topic sentence", "says the main idea"], ["supporting sentence", "gives details"], ["conclusion", "closes the paragraph"]] }),
  ],
  urdu: [
    U("قواعد اور نثر", "اسم، فعل، حرف اور نثر کا مطالعہ۔", ["اسم کی اقسام", "فعل", "حروف", "نثر کا خلاصہ"], [1, 36],
      ["اسم اور فعل کی اقسام بتانا", "سبق کا خلاصہ لکھنا"],
      { symbol: "📖", word: "قواعد", language: "urdu", summary: "قواعد اور نثر۔", cards: [["اسم", "نام"], ["فعل", "کام"], ["حرف", "ربط کا لفظ"]], quiz: ["کتاب کیا ہے؟", ["اسم", "فعل"], "اسم"] }),
  ],
  math: [
    U("Integers, fractions and decimals", "Operations on integers, fractions and decimals.", ["integers", "fractions", "decimals", "ratio and proportion"], [1, 18],
      ["Add and subtract integers", "Convert between fractions and decimals"],
      { symbol: "➕", word: "Integers", summary: "Integers, fractions and decimals.", cards: [["-3 + 5", "2"], ["1/2", "0.5"], ["3:4", "ratio"]], quiz: ["What is -3 + 5?", ["2", "-2", "8"], "2"], memory: true }),
    U("Algebra, geometry and data", "Simple equations, angles, area and averages.", ["algebraic expressions", "linear equations", "angles", "perimeter and area", "mean and median"], [19, 36],
      ["Solve a simple linear equation", "Find the area of a triangle"],
      { symbol: "📐", word: "Angle", summary: "Algebra and geometry.", cards: [["x + 3 = 7", "x = 4"], ["triangle angles", "add to 180°"], ["area of a rectangle", "length × width"]], quiz: ["Angles of a triangle add to…", ["180°", "90°"], "180°"] }),
  ],
  islamiat: [
    U("Faith, worship and seerah", "Beliefs, prayer, fasting and the Prophet's ﷺ life.", ["articles of faith", "namaz", "fasting", "life of the Prophet ﷺ in Makkah"], [1, 36],
      ["Explain the purpose of the five pillars", "Describe two events from the seerah"],
      { symbol: "🕌", word: "Islam", summary: "Faith, worship and seerah.", cards: [["Kalima", "☝️"], ["Namaz", "🕌"], ["Roza", "🌙"], ["Zakat", "🤲"], ["Hajj", "🕋"]], match: [["Namaz", "🕌"], ["Hajj", "🕋"]], memory: true }),
  ],
  science: [
    U("Living things and matter", "Cells, classification, mixtures and separation.", ["cells", "classification", "mixtures", "separation methods"], [1, 18],
      ["Name parts of a cell", "Choose a method to separate a mixture"],
      { symbol: "🔬", word: "Cell", summary: "Cells and mixtures.", cards: [["nucleus", "controls the cell"], ["cell membrane", "outer covering"], ["filtration", "separates solid from liquid"]], quiz: ["Which part controls the cell?", ["nucleus", "membrane"], "nucleus"], memory: true }),
    U("Forces, energy and the Earth", "Motion, simple machines, light and the solar system.", ["motion and speed", "simple machines", "light", "the solar system"], [19, 36],
      ["Calculate speed from distance and time"],
      { symbol: "🚀", word: "Speed", summary: "Motion and energy.", cards: [["speed", "distance ÷ time"], ["lever", "simple machine"], ["reflection", "light bounces back"]], quiz: ["Speed equals…", ["distance ÷ time", "time ÷ distance"], "distance ÷ time"] }),
  ],
  social: [
    U("Early civilisations and Pakistan's geography", "River valley civilisations; physical features of Pakistan.", ["Indus Valley", "early cities", "mountains and plains", "climate"], [1, 36],
      ["Describe life in an early city of the Indus Valley", "Name the physical regions of Pakistan"],
      { symbol: "🏺", word: "Indus", summary: "Civilisations and geography.", cards: [["Mohenjo-daro", "ancient city"], ["Indus", "main river"], ["K2", "highest peak 🏔️"]], match: [["K2", "🏔️"], ["Indus", "🌊"]], memory: true }),
  ],
  computer: [
    U("Spreadsheets and presentations", "Cells, formulas, charts and slides.", ["cells and formulas", "charts", "slides", "online safety"], [1, 36],
      ["Add numbers with a formula", "Make a chart from a table"],
      { symbol: "📊", word: "Formula", summary: "Spreadsheets and slides.", cards: [["=A1+B1", "adds two cells"], ["row", "across ↔"], ["column", "down ↕"]], quiz: ["A formula starts with…", ["=", "#"], "="] }),
  ],
};

export const CLASS7_PACK: Pack = {
  english: [
    U("Grammar and reading", "Clauses, voice, reported speech and comprehension.", ["active and passive voice", "direct and indirect speech", "clauses", "comprehension"], [1, 18],
      ["Change a sentence to passive voice", "Report a statement"],
      { symbol: "🔁", word: "Voice", summary: "Voice and reported speech.", cards: [["active", "The cat chased the mouse."], ["passive", "The mouse was chased by the cat."]], quiz: ["Which is passive?", ["The mouse was chased.", "The cat chased."], "The mouse was chased."], memory: true }),
    U("Writing: essays and reports", "Essays, reports, dialogues and creative writing.", ["essay writing", "report writing", "dialogue", "creative writing"], [19, 36],
      ["Write a three-paragraph essay"],
      { symbol: "📄", word: "Essay", summary: "Essays and reports.", cards: [["introduction", "say the topic"], ["body", "give details"], ["conclusion", "finish well"]] }),
  ],
  urdu: [
    U("نثر، نظم اور قواعد", "سبق، نظم اور قواعد کی مشق۔", ["نثر", "نظم", "قواعد", "مضمون نویسی"], [1, 36],
      ["نظم کا مفہوم بیان کرنا", "مضمون لکھنا"],
      { symbol: "📜", word: "نظم", language: "urdu", summary: "نظم اور نثر۔", cards: [["نثر", "عام تحریر"], ["نظم", "شعر کی صورت"]] }),
  ],
  math: [
    U("Algebra and equations", "Expressions, equations and inequalities.", ["algebraic expressions", "linear equations", "word problems", "inequalities"], [1, 18],
      ["Form and solve a linear equation from a word problem"],
      { symbol: "🧮", word: "Equation", summary: "Algebra and equations.", cards: [["2x = 10", "x = 5"], ["x - 4 = 3", "x = 7"]], quiz: ["Solve 3x = 12", ["x = 4", "x = 9"], "x = 4"], memory: true }),
    U("Geometry, percentages and statistics", "Triangles, circles, percentages and data handling.", ["triangles", "circles", "percentage", "profit and loss", "statistics"], [19, 36],
      ["Find the circumference of a circle", "Calculate a percentage"],
      { symbol: "⭕", word: "Circle", summary: "Geometry and percent.", cards: [["circumference", "2πr"], ["area of a circle", "πr²"], ["25% of 80", "20"]], quiz: ["Area of a circle?", ["πr²", "2πr"], "πr²"] }),
  ],
  islamiat: [
    U("Beliefs, history and character", "Articles of faith, early Islam and good conduct.", ["articles of faith", "the Prophet's ﷺ Madinah period", "rightly guided caliphs", "ethics"], [1, 36],
      ["Summarise the Madinah period"],
      { symbol: "🕌", word: "Madinah", summary: "Beliefs and early Islam.", cards: [["Hijrah", "move to Madinah"], ["Masjid Nabawi", "first mosque in Madinah"]], memory: true }),
  ],
  science: [
    U("Life processes and chemistry basics", "Nutrition, respiration, acids and bases.", ["nutrition", "respiration", "acids and bases", "physical and chemical change"], [1, 18],
      ["Test a substance as acid or base", "Distinguish physical and chemical change"],
      { symbol: "🧪", word: "Acid", summary: "Life processes and chemistry.", cards: [["acid", "turns blue litmus red"], ["base", "turns red litmus blue"]], quiz: ["Lemon juice is…", ["acid", "base"], "acid"], memory: true }),
    U("Heat, electricity and the environment", "Heat transfer, circuits and ecosystems.", ["heat transfer", "electric circuits", "ecosystems", "conservation"], [19, 36],
      ["Name three ways heat travels", "Draw a simple circuit"],
      { symbol: "🔥", word: "Heat", summary: "Heat and electricity.", cards: [["conduction", "through solids"], ["convection", "through liquids and gases"], ["radiation", "through space"]] }),
  ],
  social: [
    U("History and civics", "Muslim rule in South Asia and the structure of government.", ["Muslim rule in the subcontinent", "Mughal empire", "types of government", "rights and duties"], [1, 36],
      ["Describe the Mughal period", "Explain citizens' rights and duties"],
      { symbol: "🏛️", word: "Mughal", summary: "History and civics.", cards: [["Babur", "founder of Mughal rule"], ["Akbar", "Mughal emperor"], ["citizen", "member of a country"]] }),
  ],
  computer: [
    U("Programming and the web", "Algorithms, block and text coding, web basics.", ["algorithms", "flowcharts", "block coding", "web basics"], [1, 36],
      ["Draw a flowchart", "Write a small program"],
      { symbol: "💻", word: "Algorithm", summary: "Programming basics.", cards: [["algorithm", "steps to solve a problem"], ["loop", "repeat steps"], ["variable", "stores a value"]], quiz: ["A loop will…", ["repeat steps", "stop all steps"], "repeat steps"] }),
  ],
};

export const CLASS8_PACK: Pack = {
  english: [
    U("Language and literature", "Grammar revision, poetry and short stories.", ["conditionals", "modals", "poetry", "short stories"], [1, 18],
      ["Use conditional sentences", "Explain the theme of a poem"],
      { symbol: "📖", word: "Theme", summary: "Grammar and literature.", cards: [["if + present", "will + verb"], ["theme", "main message"]], quiz: ["The main message is the…", ["theme", "title"], "theme"], memory: true }),
    U("Writing: argument and report", "Opinion essays, reports and formal correspondence.", ["opinion essay", "formal letter", "report", "summary writing"], [19, 36],
      ["Write an opinion essay with reasons"],
      { symbol: "✍️", word: "Argue", summary: "Argument and reports.", cards: [["point", "say your view"], ["reason", "explain why"], ["example", "show it"]] }),
  ],
  urdu: [
    U("نثر، شاعری اور مضمون", "ادبی مطالعہ اور مضمون نگاری۔", ["نثر", "غزل اور نظم", "محاورے", "مضمون"], [1, 36],
      ["شعر کا مطلب بیان کرنا", "محاوروں کا استعمال"],
      { symbol: "📜", word: "محاورہ", language: "urdu", summary: "ادب اور مضمون۔", cards: [["غزل", "شعروں کا مجموعہ"], ["محاورہ", "خاص معنی والا فقرہ"]] }),
  ],
  math: [
    U("Algebra and number work", "Exponents, algebraic identities and factorisation.", ["exponents", "algebraic identities", "factorisation", "simultaneous equations"], [1, 18],
      ["Expand and factorise simple expressions"],
      { symbol: "🧮", word: "Identity", summary: "Algebra and exponents.", cards: [["(a+b)²", "a² + 2ab + b²"], ["2³", "8"]], quiz: ["What is 2³?", ["8", "6"], "8"], memory: true }),
    U("Geometry, mensuration and data", "Pythagoras, volume, surface area and probability.", ["Pythagoras", "volume", "surface area", "probability"], [19, 36],
      ["Use Pythagoras to find a side", "Find the volume of a cuboid"],
      { symbol: "📐", word: "Pythagoras", summary: "Geometry and mensuration.", cards: [["a² + b² = c²", "right triangle"], ["volume of a cuboid", "l × w × h"]], quiz: ["Volume of a cuboid?", ["l × w × h", "l + w + h"], "l × w × h"] }),
  ],
  islamiat: [
    U("Quran, hadith and history", "Selected surahs, hadith and Islamic history.", ["selected surahs", "hadith", "rightly guided caliphs", "Islamic ethics"], [1, 36],
      ["Explain one hadith and apply it to daily life"],
      { symbol: "📖", word: "Hadith", summary: "Quran and hadith.", cards: [["Quran", "word of Allah"], ["hadith", "sayings of the Prophet ﷺ"]], memory: true }),
  ],
  science: [
    U("Chemistry and physics basics", "Atoms, elements, motion and force.", ["atoms and elements", "compounds", "force and motion", "pressure"], [1, 18],
      ["Write symbols of common elements", "Explain force and pressure"],
      { symbol: "⚛️", word: "Atom", summary: "Atoms and force.", cards: [["H", "hydrogen"], ["O", "oxygen"], ["Na", "sodium"]], quiz: ["Symbol of oxygen?", ["O", "H"], "O"], memory: true }),
    U("Biology and Earth science", "Cells to systems, reproduction and the Earth.", ["tissues and organs", "reproduction in plants", "rocks and soil", "natural disasters"], [19, 36],
      ["Describe the stages of reproduction in a flowering plant"],
      { symbol: "🌸", word: "Flower", summary: "Biology and Earth science.", cards: [["pollination", "pollen moves to another flower"], ["igneous rock", "from cooled magma"]] }),
  ],
  social: [
    U("History, geography and economics", "Pakistan Movement, world geography and basic economics.", ["Pakistan Movement", "continents and oceans", "needs and wants", "trade"], [1, 36],
      ["Explain how trade works", "Locate continents and oceans on a map"],
      { symbol: "🌍", word: "World", summary: "History, geography and economics.", cards: [["need", "something we must have"], ["want", "something we would like"], ["trade", "exchange of goods"]] }),
  ],
  computer: [
    U("Databases, coding and ethics", "Tables, simple coding, digital citizenship.", ["database tables", "text-based coding", "digital citizenship", "networks"], [1, 36],
      ["Create a small table of records", "Write a short program"],
      { symbol: "🗄️", word: "Database", summary: "Databases and coding.", cards: [["record", "one row"], ["field", "one column"], ["network", "connected computers"]], quiz: ["A record is…", ["one row", "one column"], "one row"] }),
  ],
};
