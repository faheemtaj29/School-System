import type { EarlySubjectKey, PackLesson, PackUnit } from "./earlyYears.ts";

/**
 * Ready-made Class 1 and Class 2 starter outlines with interactive lessons. Original wording only:
 * unit names follow the usual primary sequence. Replace or refine them with the school's chosen board or
 * textbook series; everything stays editable, publishable and deletable.
 */
const U = (
  title: string, idea: string, topics: string[], weeks: [number, number], objectives: string[], lesson: PackLesson, periods = 8,
): PackUnit => ({ title, idea, topics, weeks, term: weeks[0] <= 18 ? "first" : "second", objectives, periods, lesson });

type Pack = Partial<Record<EarlySubjectKey, PackUnit[]>>;

export const CLASS1_PACK: Pack = {
  english: [
    U("Phonics and blends", "Letter sounds and blends such as sh, ch, th.", ["short vowels", "sh and ch", "th", "blending to read"], [1, 12],
      ["Read words with sh, ch and th", "Blend sounds to read short words"],
      { symbol: "🐟", word: "fish", summary: "Read words with sh, ch and th.", cards: [["sh", "ship 🚢"], ["ch", "chair 🪑"], ["th", "thumb 👍"], ["sh", "fish 🐟"]], match: [["ship", "🚢"], ["chair", "🪑"], ["fish", "🐟"]], quiz: ["Which word has the sound sh?", ["fish", "cat", "dog"], "fish"], memory: true }),
    U("Reading simple sentences", "Read and write short sentences.", ["nouns: naming words", "capital letter and full stop", "my family sentences", "reading aloud"], [13, 26],
      ["Read a four-line story", "Write one sentence with a capital letter and a full stop"],
      { symbol: "📖", word: "Sentence", summary: "Build and read short sentences.", cards: [["The cat sat.", "🐱"], ["I see a dog.", "🐶"], ["We like to play.", "⚽"]], quiz: ["A sentence starts with…", ["a capital letter", "a number", "a dot"], "a capital letter"] }),
    U("Describing words and action words", "Say what things look like and what they do.", ["adjectives", "verbs", "opposites", "a, an, the"], [27, 36],
      ["Use one describing word", "Name three action words"],
      { symbol: "🏃", word: "Run", summary: "Describing and action words.", cards: [["run", "🏃"], ["jump", "🤸"], ["big", "🐘"], ["small", "🐜"]], match: [["big", "🐘"], ["small", "🐜"], ["run", "🏃"]], memory: true }),
  ],
  urdu: [
    U("حروفِ تہجی کی دہرائی", "تمام حروف اور ان کی شکلیں۔", ["حروف پہچاننا", "حرف کی آواز", "حرف لکھنا"], [1, 12],
      ["حروف پڑھنا اور لکھنا"],
      { symbol: "📚", word: "حروف", language: "urdu", summary: "حروف کی دہرائی۔", cards: [["الف", "انار 🍎"], ["ب", "بطخ 🦆"], ["م", "مچھلی 🐟"], ["ک", "کتاب 📖"]], match: [["الف", "🍎"], ["ب", "🦆"], ["م", "🐟"]], trace: true, memory: true }),
    U("الفاظ اور جملے", "دو اور تین حرفی الفاظ سے جملے۔", ["دو حرفی الفاظ", "تین حرفی الفاظ", "چھوٹے جملے"], [13, 26],
      ["تین حرفی الفاظ پڑھنا", "ایک جملہ لکھنا"],
      { symbol: "✏️", word: "جملہ", language: "urdu", summary: "الفاظ سے جملے بنائیں۔", cards: [["کتاب", "📖"], ["قلم", "🖊️"], ["پھول", "🌸"]], quiz: ["قلم کی تصویر کون سی ہے؟", ["🖊️", "📖", "🌸"], "🖊️"] }),
    U("اسم اور واحد جمع", "چیزوں کے نام اور ایک سے زیادہ۔", ["اسم", "واحد", "جمع", "ضد"], [27, 36],
      ["واحد اور جمع میں فرق بتانا"],
      { symbol: "🌳", word: "درخت", language: "urdu", summary: "واحد اور جمع۔", cards: [["درخت", "🌳"], ["درخت (جمع)", "🌳🌳🌳"], ["پرندہ", "🐦"]], match: [["بڑا", "🐘"], ["چھوٹا", "🐜"]] }),
  ],
  math: [
    U("Numbers to 100", "Count, read, write and compare numbers to 100.", ["counting to 100", "tens and ones", "before, after, between", "greater and less than"], [1, 12],
      ["Count and write to 100", "Compare two numbers"],
      { symbol: "💯", word: "100", summary: "Numbers to 100.", cards: [["10", "ten"], ["25", "twenty-five"], ["50", "fifty"], ["100", "hundred"]], quiz: ["Which is greater, 45 or 54?", ["54", "45"], "54"], memory: true }),
    U("Add and subtract", "Add and subtract within 20, then 50.", ["addition facts", "subtraction facts", "word problems", "fact families"], [13, 26],
      ["Add within 20", "Subtract within 20"],
      { symbol: "➕", word: "Add", summary: "Practise add and subtract.", cards: [["7 + 5", "12"], ["9 + 6", "15"], ["14 - 6", "8"], ["18 - 9", "9"]], quiz: ["What is 8 + 7?", ["15", "14", "16"], "15"] }),
    U("Shapes, measure and time", "2D and 3D shapes, length, and the clock.", ["2D shapes", "3D shapes", "longer and shorter", "time to the hour"], [27, 36],
      ["Name shapes", "Read the time to the hour"],
      { symbol: "🕐", word: "Clock", summary: "Shapes and time.", cards: [["circle", "⚪"], ["cube", "🧊"], ["1 o'clock", "🕐"], ["3 o'clock", "🕒"]], match: [["circle", "⚪"], ["cube", "🧊"], ["1 o'clock", "🕐"]], memory: true }),
  ],
  islamiat: [
    U("Pillars and beliefs", "Kalima, namaz and what we believe.", ["Kalima Tayyiba", "five pillars", "belief in Allah and angels"], [1, 12],
      ["Say the Kalima", "Name the five pillars"],
      { symbol: "🕌", word: "Islam", summary: "Pillars and beliefs.", cards: [["Namaz", "🕌"], ["Roza", "🌙"], ["Zakat", "🤲"], ["Hajj", "🕋"]], match: [["Namaz", "🕌"], ["Roza", "🌙"], ["Hajj", "🕋"]], memory: true }),
    U("Wudu and namaz", "How to make wudu and pray.", ["steps of wudu", "parts of namaz", "azan"], [13, 26],
      ["List the steps of wudu in order"],
      { symbol: "💧", word: "Wudu", summary: "Wudu step by step.", cards: [["1", "Wash hands 🙌"], ["2", "Rinse mouth 👄"], ["3", "Wash face 🙂"], ["4", "Wash arms 💪"]], quiz: ["We wash our face in…", ["wudu", "reading", "playing"], "wudu"] }),
    U("Prophets and stories", "Stories of Prophet Muhammad ﷺ and other prophets.", ["birth of the Prophet ﷺ", "honesty", "kindness to animals"], [27, 36],
      ["Tell one story of the Prophet ﷺ"],
      { symbol: "📖", word: "Story", summary: "Stories to learn from.", cards: [["Honesty", "🗣️ Say the truth"], ["Kindness", "💛 Be kind"], ["Sharing", "🤝 Share with others"]], match: [["Honesty", "🗣️"], ["Kindness", "💛"]] }),
  ],
  gk: [
    U("Living and non-living things", "Plants, animals and things around us.", ["living things", "plants", "animals", "needs of living things"], [1, 12],
      ["Sort living and non-living things"],
      { symbol: "🌱", word: "Plant", summary: "Living and non-living.", cards: [["plant", "🌱 living"], ["rock", "🪨 non-living"], ["dog", "🐶 living"], ["chair", "🪑 non-living"]], match: [["plant", "🌱"], ["rock", "🪨"], ["dog", "🐶"]], memory: true }),
    U("My body, food and health", "Keeping clean and eating well.", ["body parts and senses", "healthy food", "cleanliness"], [13, 26],
      ["Name healthy foods", "Explain why we wash hands"],
      { symbol: "🥕", word: "Food", summary: "Health and food.", cards: [["apple", "🍎 healthy"], ["carrot", "🥕 healthy"], ["sweets", "🍬 sometimes"], ["water", "💧 every day"]], quiz: ["Which is healthy?", ["carrot", "sweets"], "carrot"] }),
    U("My country and community", "Pakistan, symbols and helpers.", ["Pakistan and its flag", "national symbols", "community helpers", "road safety"], [27, 36],
      ["Name three national symbols"],
      { symbol: "🇵🇰", word: "Pakistan", summary: "My country.", cards: [["flag", "🇵🇰"], ["doctor", "👨‍⚕️"], ["teacher", "👩‍🏫"], ["traffic light", "🚦"]], match: [["doctor", "👨‍⚕️"], ["teacher", "👩‍🏫"], ["traffic light", "🚦"]], memory: true }),
  ],
  art: [
    U("Colour, line and shape", "Warm and cool colours and drawing shapes.", ["warm and cool colours", "pattern with shapes", "drawing animals"], [1, 18],
      ["Make a pattern with shapes and colour"],
      { symbol: "🎨", word: "Colour", summary: "Colour and pattern.", cards: [["warm", "🔴🟠🟡"], ["cool", "🔵🟢🟣"]], match: [["red", "🔴"], ["blue", "🔵"], ["yellow", "🟡"]], memory: true }),
    U("Craft and design", "Paper craft and simple designs.", ["paper folding", "collage", "card making"], [19, 36],
      ["Make a simple craft"],
      { symbol: "✂️", word: "Craft", summary: "Craft ideas.", cards: [["fold", "📰"], ["cut", "✂️"], ["paste", "🧴"]] }),
  ],
};

export const CLASS2_PACK: Pack = {
  english: [
    U("Reading and spelling", "Longer words, vowel pairs and spelling rules.", ["long vowels", "vowel pairs ai, ee, oa", "plurals", "spelling practice"], [1, 12],
      ["Read words with vowel pairs", "Spell ten common words"],
      { symbol: "🐝", word: "bee", summary: "Vowel pairs and spelling.", cards: [["ai", "rain 🌧️"], ["ee", "bee 🐝"], ["oa", "boat ⛵"]], match: [["rain", "🌧️"], ["bee", "🐝"], ["boat", "⛵"]], quiz: ["Which word has ee?", ["bee", "cat", "pen"], "bee"], memory: true }),
    U("Grammar basics", "Nouns, verbs, adjectives and simple tenses.", ["nouns", "verbs", "adjectives", "past and present"], [13, 26],
      ["Name nouns, verbs and adjectives in a sentence", "Change a verb to the past"],
      { symbol: "📝", word: "Verb", summary: "Grammar in short games.", cards: [["walk", "walked"], ["jump", "jumped"], ["play", "played"]], quiz: ["Past of jump is…", ["jumped", "jumping"], "jumped"] }),
    U("Comprehension and writing", "Read a short passage and write about it.", ["short stories", "answering questions", "writing five sentences"], [27, 36],
      ["Answer three questions about a story", "Write five connected sentences"],
      { symbol: "✍️", word: "Write", summary: "Read and write short passages.", cards: [["Who?", "The character"], ["Where?", "The place"], ["What?", "What happened"]] }),
  ],
  urdu: [
    U("حروف سے الفاظ", "حروف کے ملاپ سے الفاظ۔", ["حروف کا ملاپ", "چار حرفی الفاظ", "املا"], [1, 12],
      ["الفاظ لکھنا اور پڑھنا"],
      { symbol: "📚", word: "الفاظ", language: "urdu", summary: "الفاظ پڑھیں اور لکھیں۔", cards: [["مدرسہ", "🏫"], ["پرندہ", "🐦"], ["کھلونا", "🧸"]], match: [["مدرسہ", "🏫"], ["پرندہ", "🐦"]], trace: true }),
    U("جملے اور کہانی", "جملے بنانا اور مختصر کہانی۔", ["جملے بنانا", "چھوٹی کہانی", "سوالوں کے جواب"], [13, 26],
      ["کہانی پڑھ کر سوال کا جواب دینا"],
      { symbol: "📖", word: "کہانی", language: "urdu", summary: "کہانی اور جملے۔", cards: [["کون؟", "کردار"], ["کہاں؟", "جگہ"], ["کیا؟", "واقعہ"]] }),
    U("قواعد کی ابتدا", "اسم، فعل اور ضد۔", ["اسم", "فعل", "ضد", "واحد جمع"], [27, 36],
      ["ضد الفاظ بتانا"],
      { symbol: "🔁", word: "ضد", language: "urdu", summary: "ضد الفاظ یاد کریں اور ملائیں۔", cards: [["دن", "رات"], ["بڑا", "چھوٹا"], ["اوپر", "نیچے"]], match: [["دن", "☀️"], ["رات", "🌙"]], memory: true }),
  ],
  math: [
    U("Numbers to 1000", "Place value and comparing three-digit numbers.", ["hundreds, tens, ones", "counting in 2s, 5s, 10s", "comparing numbers"], [1, 12],
      ["Read and write numbers to 1000", "Count in 2s, 5s and 10s"],
      { symbol: "🔢", word: "1000", summary: "Place value to 1000.", cards: [["100", "one hundred"], ["250", "two hundred fifty"], ["1000", "one thousand"]], quiz: ["How many tens in 50?", ["5", "50", "10"], "5"] }),
    U("Add, subtract and multiply", "Two-digit add and subtract, and tables of 2, 5 and 10.", ["two-digit addition", "two-digit subtraction", "tables of 2, 5, 10", "word problems"], [13, 26],
      ["Add and subtract two-digit numbers", "Say the 2, 5 and 10 tables"],
      { symbol: "✖️", word: "Times", summary: "Tables and sums.", cards: [["2 × 3", "6"], ["5 × 4", "20"], ["10 × 3", "30"], ["34 + 25", "59"]], quiz: ["What is 5 × 3?", ["15", "10", "20"], "15"], memory: true }),
    U("Measure, time and money", "Length, weight, time and rupees.", ["length in cm and m", "weight in kg", "telling time", "Pakistani money"], [27, 36],
      ["Read the time to the half hour", "Add small amounts of money"],
      { symbol: "💵", word: "Rupees", summary: "Measure, time and money.", cards: [["Rs 10", "💵"], ["Rs 50", "💵💵"], ["half past 3", "🕞"]], match: [["half past 3", "🕞"], ["Rs 10", "💵"]] }),
  ],
  islamiat: [
    U("Beliefs and worship", "Allah, angels, books and prophets.", ["oneness of Allah", "angels", "holy books", "prayer times"], [1, 12],
      ["Name the five daily prayers"],
      { symbol: "🕌", word: "Namaz", summary: "Five daily prayers.", cards: [["Fajr", "🌅"], ["Zuhr", "☀️"], ["Asr", "🌤️"], ["Maghrib", "🌇"], ["Isha", "🌙"]], match: [["Fajr", "🌅"], ["Maghrib", "🌇"], ["Isha", "🌙"]], memory: true }),
    U("Duas and surahs", "Short surahs and daily duas.", ["Surah Al-Fatiha", "Surah Ikhlas", "duas for the day"], [13, 26],
      ["Recite two short surahs"],
      { symbol: "📖", word: "Surah", summary: "Learn short surahs.", cards: [["Al-Fatiha", "📖 opening"], ["Al-Ikhlas", "📖 purity"]], quiz: ["The opening surah is…", ["Al-Fatiha", "Al-Ikhlas"], "Al-Fatiha"] }),
    U("Life of the Prophet ﷺ", "Early life and good character.", ["early life", "truthful and trustworthy", "kindness to neighbours"], [27, 36],
      ["Tell two things about the Prophet's ﷺ character"],
      { symbol: "💛", word: "Kind", summary: "Good character.", cards: [["Truthful", "🗣️"], ["Trustworthy", "🤝"], ["Kind", "💛"]], match: [["Truthful", "🗣️"], ["Kind", "💛"]] }),
  ],
  gk: [
    U("Plants, animals and habitats", "Where living things live and what they eat.", ["parts of a plant", "wild and farm animals", "habitats", "food chains"], [1, 12],
      ["Name parts of a plant", "Match animals to homes"],
      { symbol: "🌿", word: "Plant", summary: "Plants and habitats.", cards: [["root", "🌱 takes water"], ["stem", "🪵 holds up"], ["leaf", "🍃 makes food"], ["flower", "🌸 makes seeds"]], match: [["fish", "🌊"], ["bird", "🪺"], ["bee", "🍯"]], memory: true }),
    U("Matter, weather and earth", "Solid, liquid, gas and the weather.", ["solid liquid gas", "water cycle", "weather and seasons", "day and night"], [13, 26],
      ["Sort solids, liquids and gases"],
      { symbol: "💧", word: "Water", summary: "Matter and weather.", cards: [["ice", "🧊 solid"], ["water", "💧 liquid"], ["steam", "💨 gas"]], quiz: ["Ice is a…", ["solid", "liquid", "gas"], "solid"] }),
    U("Our Pakistan and safety", "Provinces, helpers and staying safe.", ["provinces and capital", "national heroes", "road and fire safety"], [27, 36],
      ["Name the four provinces"],
      { symbol: "🇵🇰", word: "Pakistan", summary: "Our country and safety.", cards: [["capital", "Islamabad"], ["flag", "🇵🇰"], ["fire", "🧯 call for help"]], match: [["traffic light", "🚦"], ["police", "👮"]], memory: true }),
  ],
  art: [
    U("Colour mixing and pictures", "Mix colours and paint a scene.", ["secondary colours", "landscape", "portraits of family"], [1, 18],
      ["Mix two colours to make a new one"],
      { symbol: "🎨", word: "Mix", summary: "Colour mixing.", cards: [["red + yellow", "🟠"], ["blue + yellow", "🟢"], ["red + blue", "🟣"]], match: [["red + yellow", "🟠"], ["blue + yellow", "🟢"]], memory: true }),
    U("Craft and printing", "Collage, printing and paper craft.", ["collage", "printing with objects", "paper craft"], [19, 36],
      ["Make a printed or collage picture"],
      { symbol: "🖼️", word: "Collage", summary: "Craft ideas.", cards: [["tear", "📄"], ["print", "🖐️"], ["paste", "🧴"]] }),
  ],
};
