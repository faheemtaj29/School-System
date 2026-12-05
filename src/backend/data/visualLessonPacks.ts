export type VisualLessonPack = {
  key: string;
  title: string;
  recommendedSubject: string;
  level: "early" | "primary" | "middle" | "senior";
  language: "english" | "urdu" | "bilingual";
  coverage: string;
  unit: string;
  lessons: {
    key: string;
    topic: string;
    symbol: string;
    word: string;
    sentence: string;
    spelling?: string;
    prompt: string;
    choices: string[];
    correctChoice: string;
    summary: string;
  }[];
};

export const VISUAL_LESSON_PACKS: VisualLessonPack[] = [
  {
    key: "alphabet-a-e", title: "English — Alphabet A to E", recommendedSubject: "English", level: "early", language: "english", coverage: "Five letter sounds with a word, sentence and one-choice practice each.", unit: "Alphabet",
    lessons: [
      ["a", "A for Apple", "A a", "Apple", "A is for apple.", "A P P L E", "Which word starts with A?", "Apple", "A is the first letter in apple."],
      ["b", "B for Ball", "B b", "Ball", "B is for ball.", "B A L L", "Which word starts with B?", "Ball", "B is the first letter in ball."],
      ["c", "C for Cat", "C c", "Cat", "C is for cat.", "C A T", "Which word starts with C?", "Cat", "C is the first letter in cat."],
      ["d", "D for Dog", "D d", "Dog", "D is for dog.", "D O G", "Which word starts with D?", "Dog", "D is the first letter in dog."],
      ["e", "E for Egg", "E e", "Egg", "E is for egg.", "E G G", "Which word starts with E?", "Egg", "E is the first letter in egg."],
    ].map(([key, topic, symbol, word, sentence, spelling, prompt, correctChoice, summary]) => ({ key, topic, symbol, word, sentence, spelling, prompt, choices: ["Apple", "Ball", "Cat", "Dog", "Egg"], correctChoice, summary })),
  },
  {
    key: "alphabet-f-j", title: "English — Alphabet F to J", recommendedSubject: "English", level: "early", language: "english", coverage: "Five more letter sounds with familiar words and practice.", unit: "Alphabet F to J",
    lessons: [
      ["f", "F for Fish", "F f", "Fish", "F is for fish.", "F I S H", "Which word starts with F?", "Fish"],
      ["g", "G for Goat", "G g", "Goat", "G is for goat.", "G O A T", "Which word starts with G?", "Goat"],
      ["h", "H for House", "H h", "House", "H is for house.", "H O U S E", "Which word starts with H?", "House"],
      ["i", "I for Igloo", "I i", "Igloo", "I is for igloo.", "I G L O O", "Which word starts with I?", "Igloo"],
      ["j", "J for Jam", "J j", "Jam", "J is for jam.", "J A M", "Which word starts with J?", "Jam"],
    ].map(([key, topic, symbol, word, sentence, spelling, prompt, correctChoice]) => ({ key, topic, symbol, word, sentence, spelling, prompt, choices: ["Fish", "Goat", "House", "Igloo", "Jam"], correctChoice, summary: `${symbol[0]} is the first letter in ${word.toLowerCase()}. Say the sound, read the word and practise the sentence.` })),
  },
  {
    key: "counting-1-5", title: "Maths — Counting 1 to 5", recommendedSubject: "Mathematics", level: "early", language: "english", coverage: "Recognise numerals 1–5, count objects and practise number words.", unit: "Counting 1 to 5",
    lessons: [
      ["1", "Number 1", "1", "One apple", "This is one apple.", "Which is number 1?", "1"],
      ["2", "Number 2", "2", "Two balls", "These are two balls.", "Which is number 2?", "2"],
      ["3", "Number 3", "3", "Three stars", "These are three stars.", "Which is number 3?", "3"],
      ["4", "Number 4", "4", "Four cats", "These are four cats.", "Which is number 4?", "4"],
      ["5", "Number 5", "5", "Five ducks", "These are five ducks.", "Which is number 5?", "5"],
    ].map(([key, topic, symbol, word, sentence, prompt, correctChoice]) => ({ key, topic, symbol, word, sentence, prompt, choices: ["1", "2", "3", "4", "5"], correctChoice, summary: `Recognise ${symbol}, count the objects, and say ${word.toLowerCase()}.` })),
  },
  {
    key: "colours-shapes", title: "Early learning — Colours and Shapes", recommendedSubject: "General Studies", level: "early", language: "english", coverage: "Identify four colours and basic shapes using picture symbols.", unit: "Colours and Shapes",
    lessons: [
      ["red", "Red circle", "🔴", "Red circle", "The circle is red.", "Which word matches this picture?", "Red circle"],
      ["blue", "Blue circle", "🔵", "Blue circle", "The circle is blue.", "Which word matches this picture?", "Blue circle"],
      ["yellow", "Yellow square", "🟨", "Yellow square", "The square is yellow.", "Which word matches this picture?", "Yellow square"],
      ["triangle", "Triangle", "🔺", "Triangle", "This shape is a triangle.", "Which word names this shape?", "Triangle"],
      ["square", "Square", "⬛", "Square", "This shape is a square.", "Which word names this shape?", "Square"],
    ].map(([key, topic, symbol, word, sentence, prompt, correctChoice]) => ({ key, topic, symbol, word, sentence, prompt, choices: ["Red circle", "Blue circle", "Yellow square", "Triangle", "Square"], correctChoice, summary: `Recognise the picture, name the ${word.toLowerCase()}, and practise its colour or shape.` })),
  },
  {
    key: "reading-cvc", title: "English — Short Vowel Words", recommendedSubject: "English", level: "primary", language: "english", coverage: "Read five simple short-vowel words in a sentence.", unit: "Short Vowel Reading",
    lessons: [
      ["cat", "Read: cat", "C A T", "cat", "The cat sat.", "Which word completes: The ___ sat?", "cat"],
      ["hen", "Read: hen", "H E N", "hen", "The hen has a pen.", "Which word rhymes with pen?", "hen"],
      ["pig", "Read: pig", "P I G", "pig", "The pig is big.", "Which word rhymes with big?", "pig"],
      ["fox", "Read: fox", "F O X", "fox", "The fox can hop.", "Which word completes: The ___ can hop?", "fox"],
      ["sun", "Read: sun", "S U N", "sun", "The sun is hot.", "What is hot?", "sun"],
    ].map(([key, topic, symbol, word, sentence, prompt, correctChoice]) => ({ key, topic, symbol, word, sentence, prompt, choices: ["cat", "hen", "pig", "fox", "sun"], correctChoice, summary: `Sound out ${word}, read the sentence aloud, and choose the word that fits.` })),
  },
  {
    key: "addition-to-10", title: "Maths — Addition to 10", recommendedSubject: "Mathematics", level: "primary", language: "english", coverage: "Five addition facts using totals no greater than 10.", unit: "Addition to 10",
    lessons: [
      ["1-1", "Add 1 + 1", "1 + 1", "2", "One plus one makes two.", "What is 1 + 1?", "2"],
      ["2-3", "Add 2 + 3", "2 + 3", "5", "Two plus three makes five.", "What is 2 + 3?", "5"],
      ["4-2", "Add 4 + 2", "4 + 2", "6", "Four plus two makes six.", "What is 4 + 2?", "6"],
      ["3-5", "Add 3 + 5", "3 + 5", "8", "Three plus five makes eight.", "What is 3 + 5?", "8"],
      ["6-4", "Add 6 + 4", "6 + 4", "10", "Six plus four makes ten.", "What is 6 + 4?", "10"],
    ].map(([key, topic, symbol, word, sentence, prompt, correctChoice]) => ({ key, topic, symbol, word, sentence, prompt, choices: ["2", "5", "6", "8", "10"], correctChoice, summary: `Combine the two groups, count all the objects, and check the total.` })),
  },
  {
    key: "fractions-halves-quarters", title: "Maths — Halves and Quarters", recommendedSubject: "Mathematics", level: "middle", language: "english", coverage: "Understand equal parts, halves and quarters with simple examples.", unit: "Fractions: Halves and Quarters",
    lessons: [
      ["equal-parts", "Equal parts", "1/2", "Equal parts", "A fraction names equal parts of a whole.", "What must the parts of a fraction be?", "Equal"],
      ["half-parts", "One half", "1/2", "Two equal parts", "One half is one of two equal parts.", "How many equal parts make a whole split into halves?", "2"],
      ["quarter-parts", "One quarter", "1/4", "Four equal parts", "One quarter is one of four equal parts.", "How many equal parts make a whole split into quarters?", "4"],
      ["two-halves", "Two halves", "2/2", "One whole", "Two halves make one whole.", "What do two halves make?", "One whole"],
      ["four-quarters", "Four quarters", "4/4", "One whole", "Four quarters make one whole.", "What do four quarters make?", "One whole"],
    ].map(([key, topic, symbol, word, sentence, prompt, correctChoice]) => ({ key, topic, symbol, word, sentence, prompt, choices: ["Equal", "2", "4", "One whole"], correctChoice, summary: `Use a drawing split into equal parts to explain ${word.toLowerCase()}.` })),
  },
  {
    key: "science-matter", title: "Science — States of Matter", recommendedSubject: "Science", level: "middle", language: "english", coverage: "Recognise solids, liquids and gases with familiar examples.", unit: "States of Matter",
    lessons: [
      ["solid", "Solids", "■", "Solid", "A solid keeps its shape.", "Which state of matter keeps its own shape?", "Solid"],
      ["liquid", "Liquids", "💧", "Liquid", "A liquid flows and takes the shape of its container.", "Which state flows and takes the container's shape?", "Liquid"],
      ["gas", "Gases", "☁", "Gas", "A gas spreads to fill the space around it.", "Which state spreads to fill its space?", "Gas"],
      ["ice", "Ice and water", "🧊", "Ice", "Ice is water in its solid state.", "What state is ice?", "Solid"],
      ["steam", "Water vapour", "♨", "Water vapour", "Water vapour is water in its gas state.", "What state is water vapour?", "Gas"],
    ].map(([key, topic, symbol, word, sentence, prompt, correctChoice]) => ({ key, topic, symbol, word, sentence, prompt, choices: ["Solid", "Liquid", "Gas"], correctChoice, summary: `Observe the example and describe how its state of matter behaves.` })),
  },
];

export const VISUAL_LESSON_PACK_KEYS = VISUAL_LESSON_PACKS.map((pack) => pack.key) as [string, ...string[]];

export function getVisualLessonPack(key: string) {
  return VISUAL_LESSON_PACKS.find((pack) => pack.key === key);
}
