import type { EarlySubjectKey, PackLesson, PackUnit } from "./earlyYears.ts";

/**
 * Ready-made Class 11 and Class 12 (intermediate / A-level style) starter outlines with revision
 * lessons. Original wording only. Adjust the units to the board or textbook the school follows;
 * everything stays editable.
 */
const U = (
  title: string, idea: string, topics: string[], weeks: [number, number], objectives: string[], lesson: PackLesson, periods = 12,
): PackUnit => ({ title, idea, topics, weeks, term: weeks[0] <= 18 ? "first" : "second", objectives, periods, lesson });
type Pack = Partial<Record<EarlySubjectKey, PackUnit[]>>;

export const CLASS11_PACK: Pack = {
  english: [
    U("Language and comprehension", "Advanced grammar, reading and summary skills.", ["sentence structure", "comprehension and inference", "summary writing", "vocabulary"], [1, 18],
      ["Write an accurate summary of a passage", "Use varied sentence structures"],
      { symbol: "📘", word: "Summary", summary: "Reading, inference and summary writing.", cards: [["inference", "a conclusion from clues in the text"], ["summary", "main points in your own words"], ["topic sentence", "states the main idea of a paragraph"]], quiz: ["A summary should be…", ["shorter than the original", "longer than the original"], "shorter than the original"], memory: true }),
    U("Writing and literature", "Essays, reports and literary texts.", ["argumentative essay", "report and letter writing", "poetry and prose study", "past-paper practice"], [19, 36],
      ["Write a structured argumentative essay", "Analyse a poem's theme and tone"],
      { symbol: "✍️", word: "Essay", summary: "Argument, reports and literature.", cards: [["thesis", "the main claim of an essay"], ["evidence", "facts that support a claim"], ["tone", "the writer's attitude"]] }),
  ],
  urdu: [
    U("نثر، شاعری اور تنقید", "ادبی اصناف، شاعری اور ادبی مطالعہ۔", ["نثری اصناف", "غزل اور نظم", "تنقید کا تعارف", "خلاصہ اور تشریح"], [1, 36],
      ["شعر کی تشریح کرنا", "نثری سبق کا تجزیہ کرنا"],
      { symbol: "📜", word: "تنقید", language: "urdu", summary: "ادبی اصناف اور تشریح کی مشق۔", cards: [["غزل", "ہر شعر الگ مضمون"], ["نظم", "ایک موضوع پر شاعری"], ["تنقید", "ادب کی پرکھ"]], memory: true }),
  ],
  math: [
    U("Functions, algebra and calculus I", "Functions, limits and the idea of differentiation.", ["functions and graphs", "limits", "differentiation", "applications of derivatives"], [1, 18],
      ["Differentiate simple polynomials", "Find a maximum or minimum using the derivative"],
      { symbol: "📈", word: "Derivative", summary: "Functions, limits and differentiation.", cards: [["d/dx xⁿ", "n xⁿ⁻¹"], ["d/dx constant", "0"], ["limit", "value a function approaches"]], quiz: ["d/dx of x² is…", ["2x", "x", "x²"], "2x"], memory: true }),
    U("Trigonometry, sequences and statistics", "Identities, series and data analysis.", ["trigonometric identities", "arithmetic and geometric series", "permutations and combinations", "measures of spread"], [19, 36],
      ["Prove a simple trigonometric identity", "Find the sum of a series"],
      { symbol: "📐", word: "Identity", summary: "Trigonometry, series and statistics.", cards: [["sin² + cos²", "1"], ["nCr", "n! ÷ (r!(n−r)!)"], ["sum of an AP", "n/2 (a + l)"]], quiz: ["sin²θ + cos²θ equals…", ["1", "0", "2"], "1"] }),
  ],
  islamiat: [
    U("Islamic studies: Quran, hadith and society", "Selected verses, hadith, Islamic law and social teachings.", ["selected verses and hadith", "Islamic law and its sources", "economic and social teachings", "contemporary issues"], [1, 36],
      ["Explain the sources of Islamic law", "Discuss one social teaching of Islam with examples"],
      { symbol: "📖", word: "Shariah", summary: "Sources of Islamic law and social teachings.", cards: [["Quran", "first source"], ["Sunnah", "second source"], ["ijma", "agreement of scholars"], ["qiyas", "reasoning by analogy"]], memory: true }),
  ],
  social: [
    U("Pakistan studies: history and geography", "Pakistan Movement, land and resources.", ["Pakistan Movement", "geography of Pakistan", "natural resources", "climate and environment"], [1, 36],
      ["Describe the major phases of the Pakistan Movement", "Explain how climate affects settlement"],
      { symbol: "🇵🇰", word: "Pakistan", summary: "History and geography of Pakistan.", cards: [["Lucknow Pact", "1916"], ["Lahore Resolution", "1940"], ["Indus plain", "farming heartland"]], quiz: ["Lahore Resolution year?", ["1940", "1947", "1930"], "1940"], memory: true }),
  ],
  computer: [
    U("Programming, data and networks", "Programming concepts, databases and networking.", ["programming in Python or C++", "data structures", "relational databases", "networks and the internet"], [1, 36],
      ["Write a program using functions and lists", "Design a normalised database"],
      { symbol: "💻", word: "Function", summary: "Programming, databases and networks.", cards: [["function", "reusable block of code"], ["list", "ordered collection of items"], ["primary key", "unique ID of a row"]], quiz: ["A primary key is…", ["unique for each row", "repeated"], "unique for each row"], memory: true }, 14),
  ],
  physics: [
    U("Mechanics and waves", "Vectors, kinematics, dynamics, circular motion and waves.", ["vectors", "kinematics", "Newton's laws and momentum", "circular motion and waves"], [1, 18],
      ["Resolve a vector into components", "Apply conservation of momentum"],
      { symbol: "🚀", word: "Momentum", summary: "Vectors, momentum and waves.", cards: [["momentum", "mass × velocity"], ["vector", "has size and direction"], ["frequency", "waves per second, in hertz"]], quiz: ["Momentum equals…", ["mass × velocity", "mass × acceleration"], "mass × velocity"], memory: true }),
    U("Electricity, fields and modern physics", "Electric and magnetic fields, circuits and atoms.", ["electric field and potential", "current electricity", "magnetism", "atomic and nuclear physics"], [19, 36],
      ["Calculate electric field strength", "Describe radioactive decay"],
      { symbol: "⚡", word: "Field", summary: "Fields, circuits and atoms.", cards: [["E = F/q", "electric field strength"], ["half-life", "time for half the nuclei to decay"], ["Ohm's law", "V = IR"]], quiz: ["Half-life is the time for…", ["half the nuclei to decay", "all nuclei to decay"], "half the nuclei to decay"] }),
  ],
  chemistry: [
    U("Physical chemistry", "Atomic structure, moles, bonding and energetics.", ["atomic structure", "the mole and stoichiometry", "chemical bonding", "thermochemistry"], [1, 18],
      ["Calculate moles from mass and molar mass", "Predict the shape of a simple molecule"],
      { symbol: "⚛️", word: "Mole", summary: "Moles, bonding and energetics.", cards: [["mole", "6.02 × 10²³ particles"], ["moles", "mass ÷ molar mass"], ["exothermic", "releases heat"]], quiz: ["Moles equal…", ["mass ÷ molar mass", "mass × molar mass"], "mass ÷ molar mass"], memory: true }),
    U("Organic and inorganic chemistry", "Hydrocarbons, functional groups, periodicity and equilibrium.", ["alkanes, alkenes and alcohols", "periodic trends", "chemical equilibrium", "acids and bases"], [19, 36],
      ["Name simple organic compounds", "Apply Le Chatelier's principle"],
      { symbol: "🧪", word: "Equilibrium", summary: "Organic chemistry and equilibrium.", cards: [["alkane", "single bonds only"], ["alkene", "has a double bond"], ["Le Chatelier", "system opposes a change"]], quiz: ["Alkenes contain a…", ["double bond", "triple bond only"], "double bond"] }),
  ],
  biology: [
    U("Cell biology and biochemistry", "Cell structure, biomolecules, enzymes and respiration.", ["cell structure and organelles", "carbohydrates, proteins and lipids", "enzymes", "respiration and photosynthesis"], [1, 18],
      ["Compare plant and animal cells", "Explain how temperature affects enzymes"],
      { symbol: "🔬", word: "Enzyme", summary: "Cells, biomolecules and enzymes.", cards: [["mitochondria", "release energy in respiration"], ["ribosome", "makes proteins"], ["enzyme", "biological catalyst"]], quiz: ["Respiration releases energy in the…", ["mitochondria", "nucleus"], "mitochondria"], memory: true }),
    U("Human biology and genetics", "Transport, immunity, coordination and inheritance.", ["circulation and gas exchange", "immunity", "nervous coordination", "inheritance"], [19, 36],
      ["Trace blood through the heart", "Solve a monohybrid cross"],
      { symbol: "🫀", word: "Heart", summary: "Transport, coordination and genetics.", cards: [["artery", "carries blood away from the heart"], ["vein", "carries blood to the heart"], ["allele", "version of a gene"]], quiz: ["Arteries carry blood…", ["away from the heart", "to the heart"], "away from the heart"] }),
  ],
};

export const CLASS12_PACK: Pack = {
  english: [
    U("Advanced language and analysis", "Critical reading, rhetoric and précis.", ["critical reading", "rhetorical devices", "précis and summary", "grammar for accuracy"], [1, 18],
      ["Identify rhetorical devices and their effect", "Write an accurate precis"],
      { symbol: "📘", word: "Rhetoric", summary: "Critical reading and rhetoric.", cards: [["metaphor", "says one thing is another"], ["irony", "meaning the opposite"], ["bias", "a one-sided view"]], quiz: ["A metaphor says one thing…", ["is another", "is like another"], "is another"], memory: true }),
    U("Extended writing and exam practice", "Essays, reports and timed past-paper practice.", ["extended essays", "reports and proposals", "literary analysis", "timed practice"], [19, 36],
      ["Plan and write a timed essay", "Analyse a literary extract with evidence"],
      { symbol: "✍️", word: "Analyse", summary: "Extended writing and exam practice.", cards: [["plan", "organise ideas first"], ["quote", "short evidence from the text"], ["proofread", "check for errors"]] }),
  ],
  urdu: [
    U("ادب کی تاریخ اور تنقید", "اردو ادب کا ارتقا، شاعری اور نثر کا مطالعہ۔", ["ادب کی تاریخ", "غزل اور نظم کا مطالعہ", "نثر اور افسانہ", "امتحانی مشق"], [1, 36],
      ["اردو ادب کے ادوار بیان کرنا", "افسانے کا تجزیہ کرنا"],
      { symbol: "📜", word: "ادب", language: "urdu", summary: "ادب کی تاریخ اور تجزیہ کی مشق۔", cards: [["افسانہ", "مختصر کہانی"], ["مرثیہ", "غم کی نظم"], ["قصیدہ", "تعریف کی نظم"]], memory: true }),
  ],
  math: [
    U("Calculus II and vectors", "Integration, differential equations and vectors.", ["integration", "definite integrals and area", "differential equations", "vectors in 3D"], [1, 18],
      ["Integrate polynomial and trigonometric functions", "Find the area under a curve"],
      { symbol: "∫", word: "Integral", summary: "Integration, area and vectors.", cards: [["∫ xⁿ dx", "xⁿ⁺¹/(n+1) + C"], ["∫ cos x dx", "sin x + C"], ["definite integral", "area under a curve"]], quiz: ["∫ 2x dx equals…", ["x² + C", "2 + C"], "x² + C"], memory: true }),
    U("Probability, complex numbers and revision", "Probability distributions, complex numbers and past papers.", ["probability and distributions", "complex numbers", "conic sections", "past-paper practice"], [19, 36],
      ["Calculate probabilities for a binomial distribution", "Add and multiply complex numbers"],
      { symbol: "🎲", word: "Probability", summary: "Probability, complex numbers and revision.", cards: [["i²", "−1"], ["P(A or B)", "P(A) + P(B) − P(A and B)"], ["mean of a binomial", "n × p"]], quiz: ["i² equals…", ["−1", "1", "i"], "−1"] }),
  ],
  islamiat: [
    U("Islamic studies: history and thought", "Islamic history, thought and contemporary challenges.", ["Islamic history", "Muslim scholars and science", "human rights in Islam", "contemporary challenges"], [1, 36],
      ["Describe a contribution of Muslim scholars to science", "Explain human rights in Islamic teaching"],
      { symbol: "📖", word: "Ilm", summary: "Islamic history and thought.", cards: [["Bayt al-Hikmah", "House of Wisdom in Baghdad"], ["Ibn al-Haytham", "pioneer of optics"], ["Al-Khwarizmi", "gave us algebra"]], memory: true }),
  ],
  social: [
    U("Pakistan studies: government and economy", "Constitution, politics, economy and foreign relations.", ["constitutional development", "federal and provincial government", "the economy of Pakistan", "foreign relations"], [1, 36],
      ["Outline the features of the 1973 Constitution", "Discuss challenges facing the economy"],
      { symbol: "🏛️", word: "Constitution", summary: "Government and economy of Pakistan.", cards: [["1973", "present constitution"], ["Senate", "upper house of Parliament"], ["GDP", "value of goods and services made"]], quiz: ["The present constitution is of…", ["1973", "1956"], "1973"], memory: true }),
  ],
  computer: [
    U("Software development and data", "Algorithms, object-oriented ideas, databases and ethics.", ["algorithms and complexity", "object-oriented programming", "SQL queries", "computing ethics"], [1, 36],
      ["Write a program using classes", "Write SQL to select and join data"],
      { symbol: "🗄️", word: "SQL", summary: "Programming, SQL and ethics.", cards: [["class", "blueprint for objects"], ["SELECT", "reads rows from a table"], ["JOIN", "combines related tables"]], quiz: ["A class is a…", ["blueprint for objects", "single value"], "blueprint for objects"], memory: true }, 14),
  ],
  physics: [
    U("Thermal physics and oscillations", "Gases, heat, simple harmonic motion and fields.", ["kinetic theory", "thermodynamics", "simple harmonic motion", "gravitational fields"], [1, 18],
      ["Apply the ideal gas equation", "Describe simple harmonic motion with graphs"],
      { symbol: "🌡️", word: "Oscillation", summary: "Gases, heat and oscillations.", cards: [["pV = nRT", "ideal gas equation"], ["period", "time for one oscillation"], ["SHM", "acceleration towards the centre"]], quiz: ["Period is the time for…", ["one oscillation", "half a wave"], "one oscillation"], memory: true }),
    U("Electromagnetism and quantum physics", "Induction, alternating current, photons and nuclei.", ["electromagnetic induction", "alternating current", "photoelectric effect", "nuclear physics"], [19, 36],
      ["Use Faraday's law", "Explain the photoelectric effect"],
      { symbol: "🧲", word: "Photon", summary: "Induction and quantum physics.", cards: [["photon", "packet of light energy"], ["E = hf", "photon energy"], ["Faraday's law", "emf from changing flux"]], quiz: ["Photon energy is…", ["hf", "mc"], "hf"] }),
  ],
  chemistry: [
    U("Physical chemistry II", "Kinetics, equilibrium, electrochemistry and thermodynamics.", ["rate of reaction and order", "equilibrium constants", "electrochemical cells", "enthalpy and entropy"], [1, 18],
      ["Determine reaction order from data", "Calculate cell potential"],
      { symbol: "🔋", word: "Kinetics", summary: "Kinetics, equilibrium and electrochemistry.", cards: [["rate", "change in concentration per second"], ["Kc", "ratio of products to reactants at equilibrium"], ["anode", "where oxidation happens"]], quiz: ["Oxidation happens at the…", ["anode", "cathode"], "anode"], memory: true }),
    U("Organic and applied chemistry", "Functional groups, polymers and analysis.", ["carbonyl compounds", "carboxylic acids and esters", "polymers", "chromatography and spectroscopy"], [19, 36],
      ["Name and draw carbonyl compounds", "Explain how chromatography separates mixtures"],
      { symbol: "⚗️", word: "Ester", summary: "Organic chemistry and analysis.", cards: [["aldehyde", "–CHO group"], ["carboxylic acid", "–COOH group"], ["ester", "from an acid and an alcohol"]], quiz: ["The carboxylic acid group is…", ["–COOH", "–OH"], "–COOH"] }),
  ],
  biology: [
    U("Genetics, evolution and biotechnology", "DNA, protein synthesis, evolution and genetic technology.", ["DNA replication", "protein synthesis", "evolution and speciation", "genetic engineering"], [1, 18],
      ["Describe transcription and translation", "Explain how natural selection leads to speciation"],
      { symbol: "🧬", word: "DNA", summary: "DNA, evolution and biotechnology.", cards: [["transcription", "DNA copied into mRNA"], ["translation", "mRNA read to build a protein"], ["codon", "three bases coding for an amino acid"]], quiz: ["Translation happens at the…", ["ribosome", "nucleus"], "ribosome"], memory: true }),
    U("Physiology and ecology", "Homeostasis, reproduction, ecosystems and conservation.", ["homeostasis and hormones", "reproduction and development", "energy flow in ecosystems", "conservation"], [19, 36],
      ["Explain negative feedback", "Draw an energy pyramid"],
      { symbol: "🌍", word: "Ecosystem", summary: "Physiology, ecology and conservation.", cards: [["negative feedback", "reverses a change"], ["producer", "starts the food chain"], ["biodiversity", "variety of living things"]], quiz: ["Negative feedback…", ["reverses a change", "increases a change"], "reverses a change"] }),
  ],
};
