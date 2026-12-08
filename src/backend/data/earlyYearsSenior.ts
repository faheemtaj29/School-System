import type { EarlySubjectKey, PackLesson, PackUnit } from "./earlyYears.ts";

/**
 * Ready-made Class 9 and Class 10 starter outlines (matric / O-level style) with interactive
 * revision lessons. Original wording only. Adjust the units to the board or textbook the school
 * follows; everything stays editable.
 */
const U = (
  title: string, idea: string, topics: string[], weeks: [number, number], objectives: string[], lesson: PackLesson, periods = 10,
): PackUnit => ({ title, idea, topics, weeks, term: weeks[0] <= 18 ? "first" : "second", objectives, periods, lesson });
type Pack = Partial<Record<EarlySubjectKey, PackUnit[]>>;

export const CLASS9_PACK: Pack = {
  english: [
    U("Language and comprehension", "Grammar in use, reading unseen passages and vocabulary.", ["tenses and voice", "reported speech", "comprehension", "vocabulary in context"], [1, 18],
      ["Convert sentences between active and passive voice", "Answer inference questions on an unseen passage"],
      { symbol: "📘", word: "Voice", summary: "Voice, reported speech and comprehension.", cards: [["active voice", "subject does the action"], ["passive voice", "subject receives the action"], ["reported speech", "tells what someone said"]], quiz: ["In the passive voice the subject…", ["receives the action", "does the action"], "receives the action"], memory: true }),
    U("Writing and literature", "Essays, letters, applications and short literary texts.", ["essay writing", "formal letter and application", "story and poem analysis", "précis"], [19, 36],
      ["Plan and write a five-paragraph essay", "Write a precis of a passage"],
      { symbol: "✍️", word: "Essay", summary: "Essays, letters and literature.", cards: [["introduction", "states the topic"], ["body", "develops the ideas"], ["conclusion", "sums up"]] }),
  ],
  urdu: [
    U("نثر اور شاعری", "نصاب کی نثر، غزل اور نظم کا مطالعہ۔", ["نثری اسباق", "غزل", "نظم", "تشریح"], [1, 18],
      ["شعر کی تشریح لکھنا", "سبق کا خلاصہ بیان کرنا"],
      { symbol: "📜", word: "تشریح", language: "urdu", summary: "نثر اور شاعری کا مطالعہ۔", cards: [["غزل", "شعروں کا مجموعہ"], ["نظم", "ایک موضوع پر شاعری"], ["تشریح", "شعر کی وضاحت"]], memory: true }),
    U("قواعد اور تحریر", "قواعد، مضمون نویسی، خط اور درخواست۔", ["قواعد", "مضمون نویسی", "خط اور درخواست", "مکالمہ"], [19, 36],
      ["مضمون کی ترتیب بنانا", "رسمی درخواست لکھنا"],
      { symbol: "✍️", word: "مضمون", language: "urdu", summary: "قواعد اور تحریر کی مشق۔", cards: [["تمہید", "مضمون کا آغاز"], ["متن", "اصل بات"], ["خاتمہ", "نتیجہ"]] }),
  ],
  math: [
    U("Algebra and sets", "Sets, logarithms, algebraic expressions and factorisation.", ["sets and Venn diagrams", "logarithms", "algebraic expressions", "factorisation"], [1, 18],
      ["Draw a Venn diagram for two sets", "Factorise a quadratic expression"],
      { symbol: "🧮", word: "Sets", summary: "Sets, logarithms and factorisation.", cards: [["A ∪ B", "everything in A or B"], ["A ∩ B", "only what is in both"], ["log₁₀ 100", "2"]], quiz: ["What is log₁₀ 1000?", ["3", "2", "10"], "3"], memory: true }),
    U("Geometry, trigonometry and data", "Triangles, circles, introduction to trigonometry and statistics.", ["congruent triangles", "circles", "trigonometric ratios", "mean, median and mode"], [19, 36],
      ["State the three basic trigonometric ratios", "Find the mean and median of a data set"],
      { symbol: "📐", word: "Ratio", summary: "Geometry, trigonometry and statistics.", cards: [["sin θ", "opposite ÷ hypotenuse"], ["cos θ", "adjacent ÷ hypotenuse"], ["tan θ", "opposite ÷ adjacent"]], quiz: ["tan θ equals…", ["opposite ÷ adjacent", "adjacent ÷ hypotenuse"], "opposite ÷ adjacent"] }),
  ],
  islamiat: [
    U("Quran, hadith and seerah", "Selected verses, hadith and the Prophet's ﷺ life and character.", ["selected verses with translation", "selected hadith", "seerah in Madinah", "Islamic values"], [1, 36],
      ["Explain a selected verse in simple words", "Describe the main events of the Madinah period"],
      { symbol: "📖", word: "Hadith", summary: "Quran, hadith and seerah.", cards: [["Hijrah", "migration to Madinah"], ["Masjid-e-Nabawi", "first mosque built in Madinah"], ["hadith", "sayings of the Prophet ﷺ"]], memory: true }),
  ],
  social: [
    U("Ideology and history of Pakistan", "The ideology of Pakistan and the Pakistan Movement.", ["ideology of Pakistan", "Muslim rule in the subcontinent", "Pakistan Movement", "Lahore Resolution"], [1, 18],
      ["Explain the ideology of Pakistan", "Place key events of the Pakistan Movement in order"],
      { symbol: "🇵🇰", word: "Pakistan", summary: "Ideology and history of Pakistan.", cards: [["Lahore Resolution", "passed in 1940"], ["Quaid-e-Azam", "Muhammad Ali Jinnah"], ["Allama Iqbal", "gave the idea in 1930"]], quiz: ["Lahore Resolution was passed in…", ["1940", "1930", "1947"], "1940"], memory: true }),
    U("Land, resources and government", "Geography of Pakistan, natural resources and the constitution.", ["physical features", "climate", "natural resources", "constitution and government"], [19, 36],
      ["Describe the main physical regions of Pakistan", "Name the organs of government"],
      { symbol: "🏔️", word: "Region", summary: "Geography and government of Pakistan.", cards: [["northern mountains", "highest peaks, glaciers"], ["Indus plain", "fertile farming land"], ["Balochistan plateau", "dry and rocky"]] }),
  ],
  computer: [
    U("Computing fundamentals and programming", "Data representation, hardware, software and algorithms.", ["binary numbers", "hardware and software", "algorithms and flowcharts", "programming in Python"], [1, 36],
      ["Convert small decimal numbers to binary", "Write a short Python program with a loop"],
      { symbol: "💻", word: "Binary", summary: "Binary numbers and programming.", cards: [["1010 in binary", "10 in decimal"], ["loop", "repeats instructions"], ["variable", "stores a value"]], quiz: ["Binary 101 equals…", ["5", "3", "7"], "5"], memory: true }, 12),
  ],
  physics: [
    U("Motion, force and energy", "Kinematics, Newton's laws, work, energy and power.", ["scalars and vectors", "speed and acceleration", "Newton's laws", "work, energy and power"], [1, 18],
      ["Calculate speed and acceleration from data", "State Newton's three laws"],
      { symbol: "🚀", word: "Force", summary: "Motion, force and energy.", cards: [["speed", "distance ÷ time"], ["F = ma", "force = mass × acceleration"], ["work", "force × distance"]], quiz: ["Unit of force?", ["newton", "joule", "watt"], "newton"], memory: true }),
    U("Waves, heat and electricity", "Sound, light, thermal physics and simple circuits.", ["waves and sound", "reflection and refraction", "heat and temperature", "current electricity"], [19, 36],
      ["Draw a ray diagram for a plane mirror", "Use Ohm's law in a simple circuit"],
      { symbol: "⚡", word: "Current", summary: "Waves, heat and electricity.", cards: [["V = IR", "Ohm's law"], ["unit of current", "ampere"], ["reflection", "light bouncing back"]], quiz: ["Unit of resistance?", ["ohm", "volt", "ampere"], "ohm"] }),
  ],
  chemistry: [
    U("Matter, atoms and bonding", "States of matter, atomic structure, the periodic table and bonds.", ["states of matter", "atomic structure", "periodic table", "ionic and covalent bonds"], [1, 18],
      ["Draw the electron arrangement of the first 20 elements", "Explain ionic and covalent bonding"],
      { symbol: "⚛️", word: "Atom", summary: "Atoms, periodic table and bonding.", cards: [["proton", "positive, in the nucleus"], ["electron", "negative, in shells"], ["ionic bond", "electrons are transferred"], ["covalent bond", "electrons are shared"]], quiz: ["Covalent bonds involve…", ["sharing electrons", "transferring electrons"], "sharing electrons"], memory: true }),
    U("Reactions, acids and carbon", "Chemical reactions, acids and bases, salts and organic basics.", ["chemical equations", "acids, bases and pH", "salts", "hydrocarbons"], [19, 36],
      ["Balance a simple chemical equation", "Classify a substance by its pH"],
      { symbol: "🧪", word: "pH", summary: "Reactions, acids and organic chemistry.", cards: [["pH below 7", "acid"], ["pH 7", "neutral"], ["pH above 7", "alkali"]], quiz: ["A solution with pH 3 is…", ["acidic", "alkaline", "neutral"], "acidic"] }),
  ],
  biology: [
    U("Cells and life processes", "Cell structure, enzymes, nutrition and transport.", ["cell structure", "enzymes", "nutrition", "transport in plants and humans"], [1, 18],
      ["Label a plant and an animal cell", "Describe how enzymes work"],
      { symbol: "🔬", word: "Cell", summary: "Cells, enzymes and nutrition.", cards: [["nucleus", "controls the cell"], ["chloroplast", "makes food by photosynthesis"], ["enzyme", "speeds up reactions"]], quiz: ["Photosynthesis happens in the…", ["chloroplast", "nucleus"], "chloroplast"], memory: true }),
    U("Coordination, reproduction and environment", "Nervous system, hormones, reproduction and ecosystems.", ["nervous system", "hormones", "reproduction", "ecosystems and food webs"], [19, 36],
      ["Trace a reflex arc", "Draw a food web with four organisms"],
      { symbol: "🌿", word: "Ecosystem", summary: "Coordination, reproduction and ecosystems.", cards: [["producer", "makes its own food"], ["consumer", "eats other organisms"], ["decomposer", "breaks down dead matter"]] }),
  ],
};

export const CLASS10_PACK: Pack = {
  english: [
    U("Language skills and unseen texts", "Advanced grammar, comprehension and vocabulary for the board exam.", ["clauses and sentence types", "idioms and phrasal verbs", "unseen passages", "précis and comprehension"], [1, 18],
      ["Identify and write complex sentences", "Write a clear precis"],
      { symbol: "📘", word: "Clause", summary: "Clauses and comprehension.", cards: [["main clause", "can stand alone"], ["subordinate clause", "depends on a main clause"], ["idiom", "phrase with a special meaning"]], quiz: ["A clause that cannot stand alone is…", ["subordinate", "main"], "subordinate"], memory: true }),
    U("Writing and exam preparation", "Essays, letters, stories and past-paper practice.", ["essay and story writing", "letters and applications", "dialogue writing", "past-paper practice"], [19, 36],
      ["Write a timed essay", "Complete a past-paper section in the given time"],
      { symbol: "✍️", word: "Draft", summary: "Writing and exam practice.", cards: [["plan", "decide points before writing"], ["draft", "write the first version"], ["proofread", "check spelling and grammar"]] }),
  ],
  urdu: [
    U("ادب اور تشریح", "نثر، غزل اور نظم کی تشریح اور خلاصہ۔", ["نثری اسباق", "غزل کی تشریح", "نظم کا خلاصہ", "مصنفین کا تعارف"], [1, 18],
      ["اشعار کی تشریح لکھنا", "مصنف کا تعارف بیان کرنا"],
      { symbol: "📜", word: "تشریح", language: "urdu", summary: "ادب اور تشریح کی مشق۔", cards: [["خلاصہ", "مختصر بیان"], ["تشریح", "وضاحت"], ["مصنف", "لکھنے والا"]], memory: true }),
    U("قواعد، مضمون اور امتحان کی تیاری", "قواعد، مضمون، خط اور پرانے پرچوں کی مشق۔", ["قواعد", "مضمون نگاری", "خط اور درخواست", "پرچوں کی مشق"], [19, 36],
      ["مقررہ وقت میں مضمون لکھنا"],
      { symbol: "✍️", word: "قواعد", language: "urdu", summary: "قواعد اور امتحان کی تیاری۔", cards: [["اسم", "نام"], ["صفت", "خوبی بتانے والا لفظ"], ["فعل", "کام"]] }),
  ],
  math: [
    U("Algebra, quadratics and matrices", "Quadratic equations, variation, matrices and sequences.", ["quadratic equations", "direct and inverse variation", "matrices", "sequences and series"], [1, 18],
      ["Solve a quadratic by factorisation and by formula", "Add and multiply simple matrices"],
      { symbol: "🧮", word: "Quadratic", summary: "Quadratics, variation and matrices.", cards: [["ax² + bx + c = 0", "quadratic equation"], ["discriminant", "b² − 4ac"], ["arithmetic sequence", "same difference each time"]], quiz: ["Discriminant formula?", ["b² − 4ac", "b² + 4ac"], "b² − 4ac"], memory: true }),
    U("Geometry, trigonometry and revision", "Circle theorems, trigonometry applications and past papers.", ["circle theorems", "trigonometric applications", "coordinate geometry", "past-paper practice"], [19, 36],
      ["Apply a circle theorem to find an angle", "Solve a height-and-distance problem"],
      { symbol: "📐", word: "Theorem", summary: "Circle theorems and trigonometry.", cards: [["angle in a semicircle", "90°"], ["distance formula", "√((x₂−x₁)² + (y₂−y₁)²)"], ["sin 30°", "1/2"]], quiz: ["Angle in a semicircle is…", ["90°", "180°", "45°"], "90°"] }),
  ],
  islamiat: [
    U("Quran, hadith and Islamic history", "Selected verses, hadith, the caliphate period and Islamic teachings.", ["selected verses with translation", "selected hadith", "rightly guided caliphs", "social teachings of Islam"], [1, 36],
      ["Explain the message of a selected verse", "Describe the contribution of one of the rightly guided caliphs"],
      { symbol: "📖", word: "Khilafat", summary: "Quran, hadith and the caliphs.", cards: [["Abu Bakr ؓ", "first caliph"], ["Umar ؓ", "second caliph"], ["Uthman ؓ", "third caliph"], ["Ali ؓ", "fourth caliph"]], memory: true }),
  ],
  social: [
    U("Pakistan: history and constitution", "Making of Pakistan, early challenges and constitutional development.", ["creation of Pakistan", "early challenges", "constitutions of Pakistan", "foreign policy"], [1, 18],
      ["Outline the main constitutions of Pakistan", "Explain two early challenges"],
      { symbol: "🇵🇰", word: "Constitution", summary: "History and constitution of Pakistan.", cards: [["1947", "Pakistan was created"], ["1973", "present constitution"], ["Objectives Resolution", "passed in 1949"]], quiz: ["The present constitution is of…", ["1973", "1956", "1962"], "1973"], memory: true }),
    U("Economy, environment and society", "Agriculture, industry, population and environmental issues.", ["agriculture and industry", "population", "environmental issues", "trade and development"], [19, 36],
      ["Describe the main crops and industries of Pakistan", "Suggest solutions to one environmental problem"],
      { symbol: "🌾", word: "Economy", summary: "Economy, population and environment.", cards: [["cash crop", "grown to sell"], ["population density", "people per square km"], ["deforestation", "cutting down forests"]] }),
  ],
  computer: [
    U("Databases, networks and programming", "Database design, networks, security and programming practice.", ["database tables and queries", "networks and the internet", "cyber security", "Python problem solving"], [1, 36],
      ["Design a simple two-table database", "Write a Python program with selection and loops"],
      { symbol: "🗄️", word: "Query", summary: "Databases, networks and Python.", cards: [["primary key", "unique ID of a record"], ["firewall", "blocks unwanted network traffic"], ["if statement", "chooses what to do"]], quiz: ["A primary key is…", ["unique for each record", "repeated in every record"], "unique for each record"], memory: true }, 12),
  ],
  physics: [
    U("Mechanics, energy and thermal physics", "Forces, moments, pressure, energy sources and heat transfer.", ["moments and equilibrium", "pressure", "energy sources", "heat transfer"], [1, 18],
      ["Calculate a moment about a pivot", "Compare conduction, convection and radiation"],
      { symbol: "⚙️", word: "Pressure", summary: "Mechanics, pressure and heat.", cards: [["pressure", "force ÷ area"], ["moment", "force × distance from pivot"], ["conduction", "heat through solids"]], quiz: ["Pressure equals…", ["force ÷ area", "force × area"], "force ÷ area"], memory: true }),
    U("Electricity, magnetism and atoms", "Circuits, electromagnetism, radioactivity and revision.", ["series and parallel circuits", "electromagnetic induction", "radioactivity", "past-paper practice"], [19, 36],
      ["Find total resistance in series and parallel circuits", "Describe alpha, beta and gamma radiation"],
      { symbol: "🧲", word: "Circuit", summary: "Electricity, magnetism and radioactivity.", cards: [["series circuit", "one path for current"], ["parallel circuit", "more than one path"], ["alpha particle", "helium nucleus"]], quiz: ["In a series circuit, current has…", ["one path", "many paths"], "one path"] }),
  ],
  chemistry: [
    U("Rates, energy and the periodic table", "Reaction rates, energy changes, groups and metals.", ["rates of reaction", "exothermic and endothermic", "groups of the periodic table", "reactivity series"], [1, 18],
      ["Explain what changes the rate of a reaction", "Place metals in order of reactivity"],
      { symbol: "🔥", word: "Rate", summary: "Rates of reaction and metals.", cards: [["exothermic", "gives out heat"], ["endothermic", "takes in heat"], ["catalyst", "speeds up a reaction, not used up"]], quiz: ["A catalyst…", ["speeds up a reaction", "slows a reaction"], "speeds up a reaction"], memory: true }),
    U("Organic chemistry, salts and revision", "Alkanes and alkenes, electrolysis and past-paper practice.", ["alkanes and alkenes", "electrolysis", "preparation of salts", "past-paper practice"], [19, 36],
      ["Name and draw simple alkanes and alkenes", "Describe electrolysis of molten lead bromide"],
      { symbol: "⚗️", word: "Alkane", summary: "Organic chemistry and electrolysis.", cards: [["methane", "CH₄"], ["ethene", "C₂H₄"], ["electrolysis", "breaking down by electricity"]], quiz: ["Formula of methane?", ["CH₄", "C₂H₄"], "CH₄"] }),
  ],
  biology: [
    U("Inheritance, evolution and homeostasis", "Genes, variation, natural selection and body control.", ["DNA and genes", "inheritance patterns", "natural selection", "homeostasis"], [1, 18],
      ["Complete a simple genetic cross", "Explain natural selection with an example"],
      { symbol: "🧬", word: "Gene", summary: "Genes, evolution and homeostasis.", cards: [["gene", "section of DNA for one trait"], ["allele", "version of a gene"], ["dominant", "shows when present"]], quiz: ["A gene is a section of…", ["DNA", "protein"], "DNA"], memory: true }),
    U("Human health, ecology and revision", "Disease, immunity, human impact and past-paper practice.", ["infectious diseases", "immunity and vaccination", "human impact on the environment", "past-paper practice"], [19, 36],
      ["Explain how vaccination protects people", "Describe two effects of pollution"],
      { symbol: "💉", word: "Immunity", summary: "Health, immunity and environment.", cards: [["pathogen", "organism that causes disease"], ["vaccine", "trains the body to fight a disease"], ["pollution", "harmful substances in the environment"]] }),
  ],
};
