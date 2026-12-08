import type { EarlySubjectKey, PackLesson, PackUnit } from "./earlyYears.ts";

/**
 * Ready-made Class 3, 4 and 5 starter outlines with interactive lessons. Original wording only.
 * Adjust the units to the school's chosen board or textbook series; everything stays editable.
 */
const U = (
  title: string, idea: string, topics: string[], weeks: [number, number], objectives: string[], lesson: PackLesson, periods = 8,
): PackUnit => ({ title, idea, topics, weeks, term: weeks[0] <= 18 ? "first" : "second", objectives, periods, lesson });
type Pack = Partial<Record<EarlySubjectKey, PackUnit[]>>;

export const CLASS3_PACK: Pack = {
  english: [
    U("Reading, nouns and verbs", "Short stories, common and proper nouns, action verbs.", ["common and proper nouns", "singular and plural", "action verbs", "reading a story"], [1, 18],
      ["Name common and proper nouns", "Use a verb in a sentence"],
      { symbol: "📚", word: "Noun", summary: "Nouns and verbs with short games.", cards: [["Lahore", "proper noun 🏙️"], ["city", "common noun"], ["run", "verb 🏃"]], quiz: ["Which is a proper noun?", ["Lahore", "city", "run"], "Lahore"], memory: true }),
    U("Adjectives, tenses and writing", "Describing words, past and present, a short paragraph.", ["adjectives", "present and past tense", "punctuation", "writing a paragraph"], [19, 36],
      ["Write a paragraph of five sentences"],
      { symbol: "✍️", word: "Write", summary: "Adjectives, tenses and paragraphs.", cards: [["walk", "walked"], ["eat", "ate"], ["big", "bigger"]], match: [["tall", "🦒"], ["small", "🐜"]] }),
  ],
  urdu: [
    U("حروف، الفاظ اور جملے", "املا، جملہ سازی اور مختصر عبارت۔", ["املا", "جملے بنانا", "واحد جمع", "ضد"], [1, 18],
      ["جملے بنانا اور پڑھنا"],
      { symbol: "📖", word: "جملہ", language: "urdu", summary: "جملے بنائیں اور پڑھیں۔", cards: [["کتاب", "📖"], ["قلم", "🖊️"], ["بستہ", "🎒"]], match: [["دن", "☀️"], ["رات", "🌙"]], memory: true }),
    U("اسم، فعل اور کہانی", "قواعد کی ابتدا اور کہانی کا خلاصہ۔", ["اسم", "فعل", "کہانی", "خط لکھنا"], [19, 36],
      ["کہانی کا خلاصہ لکھنا"],
      { symbol: "✉️", word: "خط", language: "urdu", summary: "قواعد اور کہانی۔", cards: [["اسم", "نام والا لفظ"], ["فعل", "کام والا لفظ"]], quiz: ["کتاب کیا ہے؟", ["اسم", "فعل"], "اسم"] }),
  ],
  math: [
    U("Place value and the four operations", "Numbers to 10 000, add, subtract, multiply, divide.", ["place value", "addition and subtraction", "multiplication tables to 10", "division facts"], [1, 18],
      ["Say tables to 10", "Add and subtract four-digit numbers"],
      { symbol: "✖️", word: "Times", summary: "Place value and tables.", cards: [["6 × 7", "42"], ["8 × 9", "72"], ["56 ÷ 7", "8"]], quiz: ["What is 7 × 8?", ["56", "54", "49"], "56"], memory: true }),
    U("Fractions, measure and data", "Halves and quarters, length, time, money, simple graphs.", ["fractions", "length and weight", "time and money", "bar graph"], [19, 36],
      ["Name simple fractions", "Read a bar graph"],
      { symbol: "🍕", word: "Fraction", summary: "Fractions and measure.", cards: [["1/2", "half 🍕"], ["1/4", "quarter 🍕"], ["3/4", "three quarters"]], match: [["1/2", "🌗"], ["1/4", "🌓"]] }),
  ],
  islamiat: [
    U("Faith, worship and the Quran", "Pillars, namaz, surahs and duas.", ["pillars of Islam", "namaz and wudu", "short surahs", "daily duas"], [1, 36],
      ["Say three short surahs", "Describe wudu and namaz"],
      { symbol: "🕌", word: "Namaz", summary: "Pillars, namaz and duas.", cards: [["Fajr", "🌅"], ["Zuhr", "☀️"], ["Asr", "🌤️"], ["Maghrib", "🌇"], ["Isha", "🌙"]], match: [["Fajr", "🌅"], ["Isha", "🌙"]], memory: true }),
  ],
  science: [
    U("Living things and the human body", "Plants, animals, bones, muscles and senses.", ["plants and animals", "parts of a plant", "bones and muscles", "five senses"], [1, 18],
      ["Name parts of a plant", "Name the five senses"],
      { symbol: "🌱", word: "Plant", summary: "Living things and the body.", cards: [["root", "takes water"], ["leaf", "makes food"], ["bone", "holds the body"]], match: [["eyes", "👀"], ["ears", "👂"], ["nose", "👃"]], quiz: ["Which part makes food?", ["leaf", "root"], "leaf"], memory: true }),
    U("Matter, energy and earth", "Solids, liquids, gases, light, sound and the weather.", ["solid liquid gas", "light and shadow", "sound", "weather"], [19, 36],
      ["Sort solids, liquids and gases"],
      { symbol: "💡", word: "Light", summary: "Matter, light and sound.", cards: [["ice", "solid 🧊"], ["water", "liquid 💧"], ["steam", "gas 💨"]], quiz: ["Water is a…", ["liquid", "solid"], "liquid"] }),
  ],
  social: [
    U("My family, school and community", "Roles, rules and helpers.", ["family and neighbours", "school rules", "community helpers", "rights and duties"], [1, 18],
      ["Name community helpers and what they do"],
      { symbol: "🏘️", word: "Community", summary: "Family, school and community.", cards: [["doctor", "👨‍⚕️"], ["teacher", "👩‍🏫"], ["police", "👮"]], match: [["doctor", "👨‍⚕️"], ["teacher", "👩‍🏫"], ["police", "👮"]], memory: true }),
    U("Pakistan and maps", "Provinces, landmarks and simple maps.", ["provinces and capitals", "landmarks", "directions", "simple map"], [19, 36],
      ["Name the four provinces and their capitals"],
      { symbol: "🗺️", word: "Map", summary: "Pakistan and maps.", cards: [["Punjab", "Lahore"], ["Sindh", "Karachi"], ["KP", "Peshawar"], ["Balochistan", "Quetta"]], quiz: ["Capital of Sindh?", ["Karachi", "Lahore"], "Karachi"] }),
  ],
  computer: [
    U("Computer basics", "Parts of a computer, mouse and keyboard.", ["input and output", "mouse and keyboard", "typing practice", "safe use"], [1, 36],
      ["Name computer parts", "Type a short line"],
      { symbol: "💻", word: "Computer", summary: "Parts of a computer.", cards: [["monitor", "🖥️ output"], ["keyboard", "⌨️ input"], ["mouse", "🖱️ input"]], match: [["monitor", "🖥️"], ["keyboard", "⌨️"], ["mouse", "🖱️"]], memory: true }),
  ],
};

export const CLASS4_PACK: Pack = {
  english: [
    U("Grammar and comprehension", "Adverbs, tenses and reading passages.", ["adverbs", "simple tenses", "comprehension", "dictionary skills"], [1, 18],
      ["Answer questions on a passage", "Use adverbs correctly"],
      { symbol: "📚", word: "Adverb", summary: "Adverbs and tenses.", cards: [["quickly", "adverb"], ["ran", "past of run"]], quiz: ["Which is an adverb?", ["quickly", "table"], "quickly"], memory: true }),
    U("Writing: letters and stories", "Informal letters, applications and stories.", ["informal letter", "simple application", "story writing", "paragraph planning"], [19, 36],
      ["Write an informal letter"],
      { symbol: "✉️", word: "Letter", summary: "Letters and stories.", cards: [["Dear", "greeting"], ["Yours", "ending"]] }),
  ],
  urdu: [
    U("قواعد اور مضمون", "اسم، فعل، صفت اور مضمون نویسی۔", ["صفت", "جملے", "درخواست", "مضمون"], [1, 36],
      ["ایک مختصر مضمون لکھنا"],
      { symbol: "📝", word: "مضمون", language: "urdu", summary: "قواعد اور مضمون۔", cards: [["اسم", "نام"], ["فعل", "کام"], ["صفت", "حالت"]], quiz: ["خوبصورت کیا ہے؟", ["صفت", "اسم"], "صفت"] }),
  ],
  math: [
    U("Big numbers and operations", "Numbers to 100 000, multiplication and division.", ["place value", "multiplication", "division", "factors and multiples"], [1, 18],
      ["Multiply and divide with remainders"],
      { symbol: "🔢", word: "Factor", summary: "Operations and factors.", cards: [["12 ÷ 4", "3"], ["6 × 8", "48"], ["factors of 6", "1, 2, 3, 6"]], quiz: ["Factors of 6 include…", ["3", "5"], "3"], memory: true }),
    U("Fractions, decimals and shapes", "Equivalent fractions, simple decimals, area and perimeter.", ["equivalent fractions", "decimals", "perimeter", "area"], [19, 36],
      ["Find perimeter of a rectangle"],
      { symbol: "📐", word: "Perimeter", summary: "Fractions, decimals, shapes.", cards: [["1/2", "2/4"], ["0.5", "half"], ["perimeter", "all sides added"]], match: [["1/2", "0.5"], ["1/4", "0.25"]] }),
  ],
  islamiat: [
    U("Beliefs, worship and seerah", "Articles of faith, fasting, zakat and the Prophet's ﷺ life.", ["articles of faith", "roza", "zakat", "life of the Prophet ﷺ"], [1, 36],
      ["Describe the purpose of fasting and zakat"],
      { symbol: "🌙", word: "Roza", summary: "Beliefs and worship.", cards: [["Roza", "🌙"], ["Zakat", "🤲"], ["Hajj", "🕋"]], match: [["Roza", "🌙"], ["Hajj", "🕋"]], memory: true }),
  ],
  science: [
    U("Plants, animals and food chains", "How living things depend on each other.", ["food chains", "habitats", "life cycles", "adaptation"], [1, 18],
      ["Draw a simple food chain"],
      { symbol: "🐛", word: "Life cycle", summary: "Food chains and life cycles.", cards: [["grass", "→ rabbit → fox"], ["egg", "→ caterpillar → butterfly"]], quiz: ["Plants make food using…", ["sunlight", "stones"], "sunlight"], memory: true }),
    U("Forces, magnets and electricity", "Push, pull, magnets and simple circuits.", ["push and pull", "magnets", "simple circuit", "conductors"], [19, 36],
      ["Build a simple circuit on paper"],
      { symbol: "🧲", word: "Magnet", summary: "Forces and electricity.", cards: [["magnet", "attracts iron 🧲"], ["battery", "gives energy 🔋"]], match: [["magnet", "🧲"], ["bulb", "💡"]] }),
  ],
  social: [
    U("Pakistan: land and people", "Mountains, rivers, culture and history.", ["mountains and rivers", "culture", "national heroes", "Independence"], [1, 36],
      ["Name major rivers and mountains"],
      { symbol: "🇵🇰", word: "Pakistan", summary: "Land and people.", cards: [["Indus", "river 🌊"], ["K2", "mountain 🏔️"], ["14 August", "Independence Day 🇵🇰"]], match: [["K2", "🏔️"], ["Indus", "🌊"]], memory: true }),
  ],
  computer: [
    U("Word processing and safe internet", "Typing, formatting and online safety.", ["typing", "formatting text", "saving files", "internet safety"], [1, 36],
      ["Type and format a short paragraph"],
      { symbol: "⌨️", word: "Typing", summary: "Word processing and safety.", cards: [["Ctrl+S", "save 💾"], ["Ctrl+B", "bold"]], quiz: ["Ctrl+S does…", ["save", "print"], "save"] }),
  ],
};

export const CLASS5_PACK: Pack = {
  english: [
    U("Grammar and reading skills", "Tenses, conjunctions, comprehension and vocabulary.", ["tenses", "conjunctions", "comprehension", "synonyms and antonyms"], [1, 18],
      ["Join sentences with conjunctions", "Find synonyms and antonyms"],
      { symbol: "🔗", word: "And", summary: "Conjunctions and vocabulary.", cards: [["and", "adds"], ["but", "contrasts"], ["because", "gives a reason"]], quiz: ["Which word gives a reason?", ["because", "but"], "because"], memory: true }),
    U("Writing: essays and letters", "Essays, formal letters and story endings.", ["essay", "formal letter", "story writing", "editing"], [19, 36],
      ["Write a short essay of three paragraphs"],
      { symbol: "📄", word: "Essay", summary: "Essays and letters.", cards: [["introduction", "say the topic"], ["body", "give the details"], ["conclusion", "finish"]] }),
  ],
  urdu: [
    U("قواعد، خط اور کہانی", "مضمون، خط اور تلخیص۔", ["مضمون", "خط", "کہانی", "محاورے"], [1, 36],
      ["خط اور مضمون لکھنا"],
      { symbol: "✉️", word: "خط", language: "urdu", summary: "خط، مضمون اور کہانی۔", cards: [["مضمون", "ابتدا، درمیان، اختتام"], ["خط", "القاب، متن، اختتام"]] }),
  ],
  math: [
    U("Fractions, decimals and percentages", "Operations with fractions and decimals; percent.", ["add and subtract fractions", "decimals", "percentages", "ratio"], [1, 18],
      ["Add fractions with like denominators", "Change a fraction to a percent"],
      { symbol: "💯", word: "Percent", summary: "Fractions, decimals and percent.", cards: [["1/2", "50%"], ["1/4", "25%"], ["3/4", "75%"]], match: [["1/2", "50%"], ["1/4", "25%"]], quiz: ["1/4 as a percent?", ["25%", "40%"], "25%"], memory: true }),
    U("Geometry, measure and data", "Angles, area, volume and averages.", ["angles", "area and volume", "average", "pie chart"], [19, 36],
      ["Find the average of five numbers"],
      { symbol: "📐", word: "Angle", summary: "Geometry and data.", cards: [["right angle", "90°"], ["straight angle", "180°"]], quiz: ["A right angle is…", ["90°", "180°"], "90°"] }),
  ],
  islamiat: [
    U("Faith, fiqh and character", "Beliefs, prayer rules, hajj and manners.", ["articles of faith", "namaz rules", "hajj", "manners and rights"], [1, 36],
      ["Explain the steps of hajj in simple words"],
      { symbol: "🕋", word: "Hajj", summary: "Faith and worship.", cards: [["Ihram", "dress of hajj"], ["Tawaf", "circling the Kaaba 🕋"]], match: [["Hajj", "🕋"], ["Namaz", "🕌"]], memory: true }),
  ],
  science: [
    U("Body systems and environment", "Digestion, breathing, circulation and caring for nature.", ["digestive system", "breathing", "heart and blood", "pollution"], [1, 18],
      ["Name the main organs of the body systems"],
      { symbol: "🫀", word: "Heart", summary: "Body systems.", cards: [["heart", "pumps blood 🫀"], ["lungs", "breathing 🫁"], ["stomach", "digests food"]], match: [["heart", "🫀"], ["lungs", "🫁"]], memory: true }),
    U("Energy, materials and space", "Forms of energy, changes of materials, Earth and space.", ["forms of energy", "reversible changes", "the solar system", "day and night"], [19, 36],
      ["Name the planets in order"],
      { symbol: "🪐", word: "Planets", summary: "Energy and space.", cards: [["Mercury", "1st"], ["Earth", "3rd 🌍"], ["Jupiter", "5th"]], quiz: ["The planet we live on?", ["Earth", "Mars"], "Earth"] }),
  ],
  social: [
    U("Government, history and the world", "Pakistan's history, government and neighbours.", ["Pakistan Movement", "government", "neighbouring countries", "natural resources"], [1, 36],
      ["Explain how the Pakistan Movement led to independence"],
      { symbol: "🏛️", word: "Government", summary: "History and government.", cards: [["Quaid-e-Azam", "founder 🇵🇰"], ["23 March", "Pakistan Day"], ["Islamabad", "capital"]], match: [["Islamabad", "🏛️"]], quiz: ["Capital of Pakistan?", ["Islamabad", "Karachi"], "Islamabad"] }),
  ],
  computer: [
    U("Spreadsheets, presentations and coding", "Simple sheets, slides and block coding.", ["spreadsheet cells", "slides", "block coding", "online safety"], [1, 36],
      ["Make a simple slide and a small table"],
      { symbol: "📊", word: "Sheet", summary: "Sheets, slides and coding.", cards: [["cell", "one box in a sheet"], ["row", "across ↔"], ["column", "down ↕"]], quiz: ["A column runs…", ["down", "across"], "down"] }),
  ],
};
