/**
 * Ready-made Play Group and Nursery learning packs. Each subject has units with topics, weeks,
 * learning objectives and one interactive lesson per unit (flashcards, matching, quiz, rhyme,
 * tracing, memory game). Everything is only a starting point: once added, teachers edit, publish,
 * unpublish or delete it from the normal Syllabus and Interactive Lessons screens.
 */
import { PREP_PACK } from "./earlyYearsPrep.ts";
import { CLASS1_PACK, CLASS2_PACK } from "./earlyYearsPrimary.ts";
import { CLASS3_PACK, CLASS4_PACK, CLASS5_PACK } from "./earlyYearsUpper.ts";
import { CLASS6_PACK, CLASS7_PACK, CLASS8_PACK } from "./earlyYearsMiddle.ts";
import { CLASS9_PACK, CLASS10_PACK } from "./earlyYearsSenior.ts";
import { CLASS11_PACK, CLASS12_PACK } from "./earlyYearsCollege.ts";

export type EarlyLevel = "play" | "nursery" | "prep" | "class1" | "class2" | "class3" | "class4" | "class5" | "class6" | "class7" | "class8" | "class9" | "class10" | "class11" | "class12";
export type EarlySubjectKey = "english" | "urdu" | "math" | "islamiat" | "gk" | "art" | "rhymes" | "play" | "science" | "social" | "computer" | "physics" | "chemistry" | "biology";

export type PackLesson = {
  symbol: string;
  word: string;
  summary: string;
  language?: "english" | "urdu" | "bilingual";
  cards?: [string, string][];
  match?: [string, string][];
  rhyme?: [string, string[]];
  quiz?: [string, string[], string];
  trace?: boolean;
  memory?: boolean;
};
export type PackUnit = {
  title: string;
  idea: string;
  topics: string[];
  weeks: [number, number];
  term: "first" | "second";
  objectives: string[];
  periods: number;
  lesson: PackLesson;
};

/** Which pack a class uses, from its name. Prep and higher classes return null. */
export function earlyYearsLevel(className: string): EarlyLevel | null {
  const n = className.toLowerCase();
  if (/pre[\s-]*nursery|play/.test(n)) return "play";
  if (/nursery/.test(n)) return "nursery";
  if (/\bprep\b|\bkg\b|kindergarten/.test(n)) return "prep";
  if (/^\s*(class|grade)?\s*(1|one|i)\b(?!\d)/.test(n) && !/^\s*(class|grade)?\s*(1|one)\d/.test(n)) return "class1";
  if (/^\s*(class|grade)?\s*(2|two|ii)\b(?!\d)/.test(n)) return "class2";
  if (/^\s*(class|grade)?\s*(3|three|iii)\b/.test(n)) return "class3";
  if (/^\s*(class|grade)?\s*(4|four|iv)\b/.test(n)) return "class4";
  if (/^\s*(class|grade)?\s*(5|five|v)\b/.test(n)) return "class5";
  if (/^\s*(class|grade)?\s*(6|six|vi)\b/.test(n)) return "class6";
  if (/^\s*(class|grade)?\s*(7|seven|vii)\b/.test(n)) return "class7";
  if (/^\s*(class|grade)?\s*(8|eight|viii)\b/.test(n)) return "class8";
  if (/^\s*(class|grade)?\s*(9|nine|ix)\b/.test(n)) return "class9";
  if (/^\s*(class|grade)?\s*(10|ten|x)\b/.test(n)) return "class10";
  if (/^\s*(class|grade)?\s*(11|eleven|xi)\b|first year|1st year|fsc.*(part)?\s*(1|i)\b|\bpart[\s-]*(1|i)\b/.test(n)) return "class11";
  if (/^\s*(class|grade)?\s*(12|twelve|xii)\b|second year|2nd year|fsc.*(part)?\s*(2|ii)\b|\bpart[\s-]*(2|ii)\b/.test(n)) return "class12";
  return null;
}

/** Which pack subject a school subject is, from its name or code. */
export function earlyYearsSubjectKey(subject: { name?: string; code?: string }): EarlySubjectKey | null {
  const s = `${subject.name || ""} ${subject.code || ""}`.toLowerCase();
  if (/rhyme|stor(y|ies)/.test(s)) return "rhymes";
  if (/play|motor/.test(s)) return "play";
  if (/art|colour|color|draw/.test(s)) return "art";
  if (/computer|\bit\b|ict/.test(s)) return "computer";
  if (/physics/.test(s)) return "physics";
  if (/chemistry/.test(s)) return "chemistry";
  if (/biology/.test(s)) return "biology";
  if (/science/.test(s)) return "science";
  if (/social|pakistan stud|mutala|geography|history/.test(s)) return "social";
  if (/general knowledge|\bgk\b/.test(s)) return "gk";
  if (/islam|quran|dua|nazra/.test(s)) return "islamiat";
  if (/urdu|urd\b/.test(s)) return "urdu";
  if (/math|number|counting|mth/.test(s)) return "math";
  if (/english|eng\b/.test(s)) return "english";
  return null;
}

const U = (
  title: string, idea: string, topics: string[], weeks: [number, number], objectives: string[], lesson: PackLesson, periods = 6,
): PackUnit => ({ title, idea, topics, weeks, term: weeks[0] <= 18 ? "first" : "second", objectives, periods, lesson });

const BASE_PACK: Record<"play" | "nursery", Partial<Record<EarlySubjectKey, PackUnit[]>>> = {
  play: {
    english: [
      U("Say hello", "Children greet, thank and use polite words.", ["Greetings", "My name", "Please and thank you"], [1, 6],
        ["Greet a teacher and friends", "Say their own name aloud"],
        { symbol: "👋", word: "Hello", summary: "Practise hello, thank you and please with pictures.", cards: [["Hello", "👋 Say hello"], ["Thank you", "🙏 Say thank you"], ["Please", "🤲 Say please"], ["Good morning", "🌅 Morning greeting"]], quiz: ["What do we say when we meet a friend?", ["Hello", "Goodbye", "Sorry"], "Hello"] }),
      U("Colours around us", "Recognise and name the main colours.", ["Red and blue", "Yellow and green", "Colour hunt"], [7, 14],
        ["Name four colours", "Find a colour in the classroom"],
        { symbol: "🎨", word: "Colours", summary: "Match each object with its colour and play the memory game.", cards: [["Red", "🍎"], ["Yellow", "🍌"], ["Green", "🌿"], ["Blue", "🌊"]], match: [["Red", "🍎"], ["Yellow", "🍌"], ["Green", "🌿"], ["Blue", "🌊"]], memory: true }),
      U("Shapes", "Recognise circle, square and triangle.", ["Circle", "Square", "Triangle"], [15, 22],
        ["Name three shapes", "Match a shape to an object"],
        { symbol: "🔺", word: "Shapes", summary: "Match shapes to everyday objects.", cards: [["Circle", "⚪ Ball, clock"], ["Square", "⬜ Window, box"], ["Triangle", "🔺 Roof, slice"]], match: [["Circle", "⚽"], ["Square", "🎁"], ["Triangle", "⛺"]] }),
      U("Letters A to E", "First letter sounds with pictures.", ["A for apple", "B for ball", "C for cat", "D for dog", "E for egg"], [23, 36],
        ["Say the sound of A to E", "Trace the letters in the air"],
        { symbol: "🍎", word: "Apple", summary: "Learn A to E with pictures and trace the letters.", cards: [["A a", "Apple 🍎"], ["B b", "Ball ⚽"], ["C c", "Cat 🐱"], ["D d", "Dog 🐶"], ["E e", "Egg 🥚"]], trace: true }),
    ],
    urdu: [
      U("آؤ سنیں", "بچے آوازیں اور سادہ الفاظ سنتے ہیں۔", ["جانوروں کی آوازیں", "اپنا نام", "سلام اور شکریہ"], [1, 8],
        ["اپنا نام بتانا", "سلام کا جواب دینا"],
        { symbol: "👂", word: "سنو", language: "urdu", summary: "سادہ الفاظ سنیں اور دہرائیں۔", cards: [["سلام", "👋 السلام علیکم"], ["شکریہ", "🙏 شکریہ"], ["نام", "🧒 میرا نام"]] }),
      U("حروف: الف ب پ", "پہلے تین حروف تصویروں کے ساتھ۔", ["الف سے انار", "ب سے بطخ", "پ سے پنکھا"], [9, 18],
        ["الف ب پ کی آواز پہچاننا"],
        { symbol: "🍎", word: "انار", language: "urdu", summary: "حروف کو تصویروں سے ملائیں۔", cards: [["الف", "انار 🍎"], ["ب", "بطخ 🦆"], ["پ", "پنکھا 🪭"]], match: [["الف", "🍎"], ["ب", "🦆"], ["پ", "🪭"]], trace: true }),
      U("رنگ", "بنیادی رنگوں کے نام۔", ["لال", "نیلا", "پیلا", "ہرا"], [19, 27],
        ["چار رنگوں کے نام لینا"],
        { symbol: "🎨", word: "رنگ", language: "urdu", summary: "رنگ اور چیزیں ملائیں۔", cards: [["لال", "🍎"], ["پیلا", "🍌"], ["ہرا", "🌿"], ["نیلا", "🌊"]], memory: true, match: [["لال", "🍎"], ["پیلا", "🍌"], ["ہرا", "🌿"], ["نیلا", "🌊"]] }),
      U("میرا جسم", "جسم کے حصوں کے نام۔", ["سر", "آنکھ اور ناک", "ہاتھ اور پاؤں"], [28, 36],
        ["جسم کے پانچ حصے پہچاننا"],
        { symbol: "🧍", word: "جسم", language: "urdu", summary: "جسم کے حصوں کے نام سیکھیں۔", cards: [["آنکھ", "👁️"], ["ناک", "👃"], ["ہاتھ", "✋"], ["پاؤں", "🦶"]] }),
    ],
    math: [
      U("Count 1 to 5", "Count real objects one by one.", ["One to three", "Four and five", "Counting fingers"], [1, 9],
        ["Count up to five objects"],
        { symbol: "5️⃣", word: "Five", summary: "Count the pictures from one to five.", cards: [["1", "🍎"], ["2", "🍎🍎"], ["3", "🍎🍎🍎"], ["4", "🍎🍎🍎🍎"], ["5", "🍎🍎🍎🍎🍎"]], match: [["1", "🍎"], ["2", "🍎🍎"], ["3", "🍎🍎🍎"]], trace: true }),
      U("Count 6 to 10", "Extend counting to ten.", ["Six to eight", "Nine and ten", "Count and clap"], [10, 18],
        ["Count up to ten objects"],
        { symbol: "🔟", word: "Ten", summary: "Count from six to ten.", cards: [["6", "⭐⭐⭐⭐⭐⭐"], ["7", "⭐⭐⭐⭐⭐⭐⭐"], ["8", "⭐⭐⭐⭐⭐⭐⭐⭐"], ["9", "⭐ x 9"], ["10", "⭐ x 10"]] }),
      U("Big and small", "Compare size and quantity.", ["Big and small", "Long and short", "More and less"], [19, 27],
        ["Say which is bigger or smaller"],
        { symbol: "🐘", word: "Big", summary: "Pick the bigger and smaller picture.", cards: [["Big", "🐘"], ["Small", "🐜"], ["Long", "🐍"], ["Short", "🐛"]], quiz: ["Which one is big?", ["🐘 Elephant", "🐜 Ant"], "🐘 Elephant"] }),
      U("Shapes and patterns", "Sort by shape and continue a simple pattern.", ["Sort shapes", "Red blue pattern", "Make a pattern"], [28, 36],
        ["Continue an ABAB pattern"],
        { symbol: "🔷", word: "Pattern", summary: "Match shapes and complete patterns.", match: [["Circle", "⚪"], ["Square", "⬜"], ["Triangle", "🔺"]], memory: true }),
    ],
    islamiat: [
      U("Bismillah and Alhamdulillah", "Start with Bismillah and thank Allah.", ["Say Bismillah before eating", "Say Alhamdulillah after eating"], [1, 9],
        ["Say Bismillah before eating"],
        { symbol: "🤲", word: "Bismillah", summary: "Learn when we say Bismillah and Alhamdulillah.", cards: [["Bismillah", "Before eating and starting work"], ["Alhamdulillah", "After eating, to thank Allah"]], quiz: ["When do we say Bismillah?", ["Before eating", "After sleeping", "At the park only"], "Before eating"] }),
      U("Salam and good manners", "Greet others with Assalamu alaikum.", ["Assalamu alaikum", "Wa alaikum assalam", "Sharing with friends"], [10, 20],
        ["Greet with salam", "Share a toy"],
        { symbol: "🤝", word: "Salam", summary: "Practise salam and sharing.", cards: [["Assalamu alaikum", "We say it when we meet"], ["Wa alaikum assalam", "The answer to salam"], ["Sharing", "Give a toy to a friend"]] }),
      U("Allah made everything", "Look at creation with wonder.", ["Sun and moon", "Animals and trees", "Thank Allah"], [21, 29],
        ["Name three things Allah made"],
        { symbol: "🌙", word: "Allah made", summary: "Match creation pictures.", cards: [["Sun", "☀️"], ["Moon", "🌙"], ["Tree", "🌳"], ["Animals", "🐑"]], memory: true, match: [["Sun", "☀️"], ["Moon", "🌙"], ["Tree", "🌳"], ["Animals", "🐑"]] }),
      U("Our Prophet is kind", "Kindness in the life of Prophet Muhammad (peace be upon him).", ["Kindness", "Honesty", "Love for animals"], [30, 36],
        ["Name one kind thing to do"],
        { symbol: "💚", word: "Kind", summary: "Kind actions we can do every day.", cards: [["Kindness", "Help a friend"], ["Honesty", "Always tell the truth"], ["Love animals", "Be gentle with animals"]] }),
    ],
    gk: [
      U("My body", "Name the main parts of the body.", ["Head and face", "Hands and feet", "Taking care of my body"], [1, 9],
        ["Point to and name body parts"],
        { symbol: "🧒", word: "Body", summary: "Match body parts with pictures.", cards: [["Eyes", "👀"], ["Nose", "👃"], ["Hands", "✋"], ["Feet", "🦶"]], match: [["Eyes", "👀"], ["Nose", "👃"], ["Hands", "✋"], ["Feet", "🦶"]] }),
      U("My family", "Know the people in the family.", ["Mother and father", "Brother and sister", "Grandparents"], [10, 18],
        ["Name family members"],
        { symbol: "👨‍👩‍👧", word: "Family", summary: "Learn the names for family members.", cards: [["Mother", "👩"], ["Father", "👨"], ["Brother", "👦"], ["Sister", "👧"]] }),
      U("Animals we see", "Home, farm and wild animals.", ["Pets", "Farm animals", "Animal sounds"], [19, 28],
        ["Match animals to their sounds"],
        { symbol: "🐄", word: "Animals", summary: "Match animals and their sounds.", match: [["Cow", "Moo"], ["Cat", "Meow"], ["Dog", "Woof"], ["Duck", "Quack"]], memory: true, cards: [["Cow", "🐄"], ["Cat", "🐱"], ["Dog", "🐶"], ["Duck", "🦆"]] }),
      U("Fruits and vegetables", "Healthy food names and colours.", ["Fruits", "Vegetables", "Healthy food"], [29, 36],
        ["Name four fruits"],
        { symbol: "🍌", word: "Fruit", summary: "Name fruits and vegetables.", cards: [["Apple", "🍎"], ["Banana", "🍌"], ["Carrot", "🥕"], ["Tomato", "🍅"]], match: [["Apple", "🍎"], ["Banana", "🍌"], ["Carrot", "🥕"], ["Tomato", "🍅"]] }),
    ],
    art: [
      U("Lines and scribbles", "Free drawing builds hand control.", ["Straight lines", "Curvy lines", "Free scribble"], [1, 9],
        ["Hold a crayon correctly"],
        { symbol: "🖍️", word: "Draw", summary: "Trace simple lines.", cards: [["Straight line", "➖"], ["Curvy line", "〰️"], ["Circle", "⭕"]], trace: true }),
      U("Colour fill", "Stay inside the lines while colouring.", ["Big pictures", "One colour at a time", "Choose my colours"], [10, 18],
        ["Colour a simple picture"],
        { symbol: "🎨", word: "Colour", summary: "Pick colours for objects.", cards: [["Sun", "Yellow"], ["Grass", "Green"], ["Sky", "Blue"], ["Apple", "Red"]], match: [["Sun", "🟡"], ["Grass", "🟢"], ["Sky", "🔵"], ["Apple", "🔴"]] }),
      U("Finger painting", "Explore paint with fingers and hands.", ["Dots", "Hand prints", "Mix two colours"], [19, 28],
        ["Make a picture with finger paint"],
        { symbol: "🖐️", word: "Paint", summary: "See what happens when two colours mix.", cards: [["Red + Yellow", "🟠 Orange"], ["Blue + Yellow", "🟢 Green"]], quiz: ["Blue and yellow make?", ["Green", "Pink", "Black"], "Green"] }),
      U("Tear and stick", "Paper tearing and sticking.", ["Tear paper", "Stick on card", "Make a collage"], [29, 36],
        ["Make a simple collage"],
        { symbol: "✂️", word: "Collage", summary: "Steps to make a paper collage.", cards: [["Step 1", "Tear coloured paper"], ["Step 2", "Put glue on the card"], ["Step 3", "Stick the pieces"]] }),
    ],
    rhymes: [
      U("Action rhymes", "Move and sing together.", ["Clap hands", "Wake up", "Wave goodbye"], [1, 9],
        ["Join in with actions"],
        { symbol: "👏", word: "Clap", summary: "A short action rhyme to join in.", rhyme: ["Clap clap clap", ["Clap clap clap, clap your hands,", "Stamp stamp stamp, stamp your feet,", "Wave wave wave, say goodbye,", "Sit down quietly on your seat."]] }),
      U("Animal sounds", "Rhymes about farm animals.", ["The cow says moo", "The duck says quack"], [10, 18],
        ["Say the sound each animal makes"],
        { symbol: "🐄", word: "Moo", summary: "Join the animal sound rhyme.", rhyme: ["On the little farm", ["The cow says moo, moo, moo,", "The duck says quack, quack, quack,", "The sheep says baa, baa, baa,", "And the farmer says, come back!"]], match: [["Cow", "Moo"], ["Duck", "Quack"], ["Sheep", "Baa"]] }),
      U("Story time", "Listen to a short picture story.", ["Look at the pictures", "What happens next?", "Tell it again"], [19, 28],
        ["Retell a short story with pictures"],
        { symbol: "📖", word: "Story", summary: "The little bird finds a friend: picture story.", cards: [["Page 1", "🐦 A little bird is alone"], ["Page 2", "🐱 A cat says hello"], ["Page 3", "🤝 They become friends"]] }),
      U("Counting rhyme", "Count with a simple rhyme.", ["One two three", "Four five six"], [29, 36],
        ["Count to six with a rhyme"],
        { symbol: "🔢", word: "Count", summary: "Count along with the rhyme.", rhyme: ["Count with me", ["One, two, three, look at me,", "Four, five, six, pick up sticks,", "Count with me, count with me,", "Now we count to ten, you see!"]] }),
    ],
    play: [
      U("Run, jump and balance", "Large movement and balance.", ["Walk on a line", "Jump with two feet", "Stand on one foot"], [1, 9],
        ["Balance on one foot for three counts"],
        { symbol: "🤸", word: "Move", summary: "Which movement is it?", cards: [["Run", "🏃"], ["Jump", "🦘"], ["Balance", "🧘"]], quiz: ["Which one is jump?", ["🦘", "🧘", "🛌"], "🦘"] }),
      U("Ball skills", "Roll, throw and catch a soft ball.", ["Roll", "Throw", "Catch"], [10, 18],
        ["Roll a ball to a friend"],
        { symbol: "⚽", word: "Ball", summary: "Ball actions.", cards: [["Roll", "Push the ball along"], ["Throw", "Toss it gently"], ["Catch", "Hold it with two hands"]] }),
      U("Sort and stack", "Sorting by colour and size.", ["Sort by colour", "Stack blocks", "Fit shapes"], [19, 28],
        ["Sort objects by colour"],
        { symbol: "🧱", word: "Sort", summary: "Match items that go together.", match: [["Red block", "🟥"], ["Blue block", "🟦"], ["Green block", "🟩"]], memory: true }),
      U("Play together", "Sharing, turns and kind words.", ["Take turns", "Share toys", "Help a friend"], [29, 36],
        ["Wait for a turn"],
        { symbol: "🧸", word: "Share", summary: "Kind ways to play together.", cards: [["Take turns", "Wait and then play"], ["Share", "Let a friend use it"], ["Help", "Pick up the toys together"]] }),
    ],
  },
  nursery: {
    english: [
      U("Letters A to F", "Sounds and shapes of A to F.", ["A apple", "B ball", "C cat", "D dog", "E egg", "F fish"], [1, 6],
        ["Say and trace A to F"],
        { symbol: "🍎", word: "Apple", summary: "Learn A to F with pictures.", cards: [["A a", "Apple 🍎"], ["B b", "Ball ⚽"], ["C c", "Cat 🐱"], ["D d", "Dog 🐶"], ["E e", "Egg 🥚"], ["F f", "Fish 🐟"]], trace: true }),
      U("Letters G to L", "Sounds and shapes of G to L.", ["G goat", "H hat", "I ice cream", "J jug", "K kite", "L lion"], [7, 12],
        ["Say and trace G to L"],
        { symbol: "🦁", word: "Lion", summary: "Learn G to L.", cards: [["G g", "Goat 🐐"], ["H h", "Hat 🎩"], ["I i", "Ice cream 🍦"], ["J j", "Jug 🫗"], ["K k", "Kite 🪁"], ["L l", "Lion 🦁"]], trace: true }),
      U("Letters M to R", "Sounds and shapes of M to R.", ["M mango", "N nest", "O orange", "P parrot", "Q queen", "R rabbit"], [13, 20],
        ["Say and trace M to R"],
        { symbol: "🥭", word: "Mango", summary: "Learn M to R.", cards: [["M m", "Mango 🥭"], ["N n", "Nest 🪺"], ["O o", "Orange 🍊"], ["P p", "Parrot 🦜"], ["Q q", "Queen 👑"], ["R r", "Rabbit 🐰"]], trace: true }),
      U("Letters S to Z", "Sounds and shapes of S to Z.", ["S sun", "T tree", "U umbrella", "V van", "W watch", "X Y Z"], [21, 28],
        ["Say and trace S to Z"],
        { symbol: "☀️", word: "Sun", summary: "Learn S to Z.", cards: [["S s", "Sun ☀️"], ["T t", "Tree 🌳"], ["U u", "Umbrella ☂️"], ["V v", "Van 🚐"], ["W w", "Watch ⌚"], ["Z z", "Zebra 🦓"]], trace: true }),
      U("Three-letter words", "Blend sounds into words.", ["cat", "hat", "pen", "sun", "bus"], [29, 36],
        ["Read five three-letter words"],
        { symbol: "📚", word: "cat", summary: "Type and read simple words.", cards: [["cat", "🐱"], ["hat", "🎩"], ["pen", "🖊️"], ["sun", "☀️"], ["bus", "🚌"]], match: [["cat", "🐱"], ["hat", "🎩"], ["pen", "🖊️"], ["sun", "☀️"]], memory: true }),
    ],
    urdu: [
      U("حروف: الف سے ث", "پہلے چھ حروف اور ان کے الفاظ۔", ["الف انار", "ب بطخ", "پ پنکھا", "ت تتلی", "ٹ ٹوپی", "ث ثمر"], [1, 9],
        ["چھ حروف پہچاننا اور لکھنا"],
        { symbol: "🦋", word: "تتلی", language: "urdu", summary: "حروف اور تصویریں ملائیں۔", cards: [["الف", "انار 🍎"], ["ب", "بطخ 🦆"], ["پ", "پنکھا 🪭"], ["ت", "تتلی 🦋"], ["ٹ", "ٹوپی 🧢"]], trace: true }),
      U("حروف: ج چ ح خ", "اگلے حروف اور ان کے الفاظ۔", ["ج جہاز", "چ چڑیا", "ح حلوہ", "خ خرگوش"], [10, 18],
        ["ان حروف سے شروع ہونے والے الفاظ بولنا"],
        { symbol: "🐰", word: "خرگوش", language: "urdu", summary: "حروف اور الفاظ۔", cards: [["ج", "جہاز ✈️"], ["چ", "چڑیا 🐦"], ["خ", "خرگوش 🐰"]], match: [["ج", "✈️"], ["چ", "🐦"], ["خ", "🐰"]] }),
      U("حروف: د ڈ ر ز", "تیسرا گروپ۔", ["د دروازہ", "ڈ ڈبہ", "ر روٹی", "ز زیبرا"], [19, 27],
        ["حروف کے الفاظ جوڑنا"],
        { symbol: "🚪", word: "دروازہ", language: "urdu", summary: "حروف کی مشق۔", cards: [["د", "دروازہ 🚪"], ["ر", "روٹی 🫓"], ["ز", "زیبرا 🦓"]], trace: true }),
      U("رنگ اور پھل", "رنگوں اور پھلوں کے نام۔", ["آم", "سیب", "کیلا", "لال پیلا"], [28, 36],
        ["پانچ پھلوں کے نام"],
        { symbol: "🥭", word: "آم", language: "urdu", summary: "پھل پہچانیں۔", cards: [["آم", "🥭"], ["سیب", "🍎"], ["کیلا", "🍌"], ["انگور", "🍇"]], memory: true, match: [["آم", "🥭"], ["سیب", "🍎"], ["کیلا", "🍌"], ["انگور", "🍇"]] }),
    ],
    math: [
      U("Count and write 1 to 10", "Count objects and write the numbers.", ["Count to ten", "Write 1 to 5", "Write 6 to 10"], [1, 8],
        ["Count and write 1 to 10"],
        { symbol: "🔢", word: "Numbers", summary: "Match numbers to groups and trace them.", cards: [["1", "one"], ["2", "two"], ["3", "three"], ["4", "four"], ["5", "five"]], match: [["3", "🍎🍎🍎"], ["4", "🍎🍎🍎🍎"], ["5", "🍎🍎🍎🍎🍎"]], trace: true }),
      U("Numbers 11 to 20", "Count beyond ten.", ["Eleven to fifteen", "Sixteen to twenty", "Number order"], [9, 16],
        ["Count to twenty"],
        { symbol: "2️⃣0️⃣", word: "Twenty", summary: "Number names and order.", cards: [["11", "eleven"], ["12", "twelve"], ["15", "fifteen"], ["20", "twenty"]], quiz: ["What comes after 19?", ["20", "18", "21"], "20"] }),
      U("Add with objects", "Put groups together.", ["One more", "Add two groups", "Sum up to ten"], [17, 24],
        ["Add two small groups using objects"],
        { symbol: "➕", word: "Add", summary: "Count both groups together.", quiz: ["2 apples and 1 apple make?", ["3", "2", "5"], "3"], cards: [["1 + 1", "2"], ["2 + 1", "3"], ["2 + 2", "4"]] }),
      U("Shapes and patterns", "Shapes in the world and patterns.", ["Circle square triangle rectangle", "Patterns", "Sorting"], [25, 31],
        ["Name four shapes"],
        { symbol: "🔷", word: "Shapes", summary: "Shape match and memory game.", match: [["Circle", "⚪"], ["Square", "⬜"], ["Triangle", "🔺"], ["Rectangle", "▭"]], memory: true }),
      U("Before, after and between", "Position and order.", ["Before", "After", "Between"], [32, 36],
        ["Say the number before and after"],
        { symbol: "↔️", word: "Between", summary: "Number order quiz.", quiz: ["What comes between 4 and 6?", ["5", "7", "3"], "5"], cards: [["Before 5", "4"], ["After 5", "6"], ["Between 4 and 6", "5"]] }),
    ],
    islamiat: [
      U("Kalima Tayyiba", "Listen to and repeat the first Kalima with the teacher.", ["Listen and repeat", "What it means"], [1, 9],
        ["Repeat the first Kalima after the teacher"],
        { symbol: "☪️", word: "Kalima", summary: "Listen and repeat the first Kalima; the teacher adds the audio.", cards: [["Kalima Tayyiba", "The first Kalima"], ["Meaning", "Allah is One and Muhammad (peace be upon him) is His messenger"]] }),
      U("Daily duas", "Short duas for daily life.", ["Before eating", "Before sleeping", "Entering home"], [10, 18],
        ["Say a dua before eating"],
        { symbol: "🍽️", word: "Dua", summary: "When we say each dua.", cards: [["Before eating", "Say Bismillah"], ["Before sleeping", "Say the sleeping dua"], ["Entering home", "Say salam to the family"]], quiz: ["When do we say Bismillah?", ["Before eating", "At the park", "In the rain"], "Before eating"] }),
      U("Five daily prayers", "Know the names of the prayers.", ["Fajr", "Zuhr", "Asr", "Maghrib", "Isha"], [19, 27],
        ["Name the five prayers"],
        { symbol: "🕌", word: "Prayer", summary: "Match prayers with the time of day.", match: [["Fajr", "🌅 Dawn"], ["Zuhr", "☀️ Noon"], ["Asr", "🌤️ Afternoon"], ["Maghrib", "🌇 Sunset"], ["Isha", "🌙 Night"]], memory: true }),
      U("Good manners", "Respect, honesty and cleanliness.", ["Respect elders", "Speak the truth", "Keep clean"], [28, 36],
        ["Show respect to elders"],
        { symbol: "🌸", word: "Manners", summary: "Good manners cards.", cards: [["Respect", "Greet elders with salam"], ["Truth", "Always speak the truth"], ["Clean", "Wash hands before eating"]] }),
    ],
    gk: [
      U("My school", "People and places in school.", ["Teacher", "Classroom", "Playground"], [1, 7],
        ["Name three places in the school"],
        { symbol: "🏫", word: "School", summary: "Match school places.", cards: [["Teacher", "👩‍🏫"], ["Classroom", "🪑"], ["Playground", "🛝"], ["Library", "📚"]], match: [["Teacher", "👩‍🏫"], ["Classroom", "🪑"], ["Playground", "🛝"], ["Library", "📚"]] }),
      U("Days of the week", "Seven days in order.", ["Monday to Wednesday", "Thursday to Sunday", "Today and tomorrow"], [8, 15],
        ["Say the days in order"],
        { symbol: "📅", word: "Days", summary: "Days of the week.", cards: [["Monday", "1"], ["Tuesday", "2"], ["Wednesday", "3"], ["Thursday", "4"], ["Friday", "5"], ["Saturday", "6"], ["Sunday", "7"]] }),
      U("Weather and seasons", "Sunny, rainy, hot and cold.", ["Sunny", "Rainy", "Four seasons"], [16, 23],
        ["Name four kinds of weather"],
        { symbol: "🌦️", word: "Weather", summary: "Match weather and clothes.", match: [["Sunny", "😎"], ["Rainy", "☂️"], ["Cold", "🧥"], ["Hot", "🥵"]], cards: [["Sunny", "☀️"], ["Rainy", "🌧️"], ["Windy", "💨"], ["Snowy", "❄️"]] }),
      U("Community helpers", "People who help us.", ["Doctor", "Police", "Farmer", "Driver"], [24, 30],
        ["Say how a helper helps us"],
        { symbol: "🧑‍⚕️", word: "Helper", summary: "Match helpers to their work.", match: [["Doctor", "💉"], ["Farmer", "🌾"], ["Driver", "🚌"], ["Teacher", "📚"]], cards: [["Doctor", "🧑‍⚕️ Keeps us healthy"], ["Farmer", "🧑‍🌾 Grows food"], ["Driver", "🧑‍✈️ Takes us places"]] }),
      U("Transport", "Road, air and water transport.", ["Road", "Air", "Water"], [31, 36],
        ["Sort transport by road, air and water"],
        { symbol: "🚌", word: "Bus", summary: "Land, air and water transport.", cards: [["Bus", "🚌 Road"], ["Aeroplane", "✈️ Air"], ["Boat", "⛵ Water"], ["Train", "🚆 Rail"]], memory: true, match: [["Bus", "🚌"], ["Aeroplane", "✈️"], ["Boat", "⛵"], ["Train", "🚆"]] }),
    ],
    art: [
      U("Colour mixing", "Mix primary colours.", ["Red and yellow", "Blue and yellow", "Red and blue"], [1, 9],
        ["Say which colours make orange, green and purple"],
        { symbol: "🎨", word: "Mix", summary: "Colour mixing quiz.", cards: [["Red + Yellow", "🟠 Orange"], ["Blue + Yellow", "🟢 Green"], ["Red + Blue", "🟣 Purple"]], quiz: ["Red and blue make?", ["Purple", "Green", "Orange"], "Purple"] }),
      U("Drawing with shapes", "Draw a house, sun and flower.", ["Draw a house", "Draw a flower", "Draw my family"], [10, 18],
        ["Draw a picture using three shapes"],
        { symbol: "🏠", word: "House", summary: "Which shapes make a house?", cards: [["Square", "The walls"], ["Triangle", "The roof"], ["Rectangle", "The door"]], trace: true }),
      U("Paper craft", "Fold and cut simple paper animals.", ["Fold a boat", "Cut a fish", "Paper bird"], [19, 27],
        ["Make a paper fish"],
        { symbol: "🐟", word: "Craft", summary: "Craft steps.", cards: [["Step 1", "Fold the paper"], ["Step 2", "Cut the shape"], ["Step 3", "Colour it"]] }),
      U("Print with objects", "Print with leaves, sponges and fingers.", ["Leaf print", "Sponge print", "Pattern print"], [28, 36],
        ["Make a repeating print pattern"],
        { symbol: "🍃", word: "Print", summary: "Pattern match.", match: [["Leaf", "🍃"], ["Sponge", "🧽"], ["Finger", "👆"]], memory: true }),
    ],
    rhymes: [
      U("Wake up rhyme", "A morning action rhyme.", ["Stretch up", "Wash face", "Brush teeth"], [1, 9],
        ["Join the actions of the rhyme"],
        { symbol: "🌅", word: "Wake up", summary: "Morning routine rhyme.", rhyme: ["Good morning", ["Stretch up high, touch the sky,", "Wash my face, brush my teeth,", "Put on shoes, I am ready,", "Good morning to everyone!"]] }),
      U("Rain rhyme", "A short rhyme about rain.", ["Drip drop", "Umbrella", "Puddles"], [10, 18],
        ["Say the rhyme with actions"],
        { symbol: "🌧️", word: "Rain", summary: "Rain rhyme and matching.", rhyme: ["Drip drop rain", ["Drip drop, drip drop, rain is here,", "Open my umbrella, nice and near,", "Jump in puddles, splash splash splash,", "Rain goes away, hello sun, hurray!"]], match: [["Rain", "🌧️"], ["Umbrella", "☂️"], ["Sun", "☀️"]] }),
      U("Counting ducks", "Count down with ducks.", ["Five ducks", "Counting down"], [19, 27],
        ["Count down from five"],
        { symbol: "🦆", word: "Ducks", summary: "Counting down rhyme.", rhyme: ["Five little ducks", ["Five little ducks went swimming by,", "One said quack and waved goodbye,", "Four little ducks are left to play,", "Count again and sing today!"]] }),
      U("Story: sharing is caring", "A short story about sharing.", ["Meet the characters", "The problem", "How they share"], [28, 36],
        ["Retell the story in three steps"],
        { symbol: "📖", word: "Story", summary: "Put the story in order.", cards: [["Page 1", "🧒 Ali has one big apple"], ["Page 2", "👧 Sara has none"], ["Page 3", "🍎 Ali shares half with Sara"]] }),
    ],
    play: [
      U("Balance and hop", "Balance, hop and skip.", ["Hop on one foot", "Walk on a line", "Skip"], [1, 9],
        ["Hop five times on one foot"],
        { symbol: "🤸", word: "Hop", summary: "Movement words.", cards: [["Hop", "On one foot"], ["Skip", "Step and hop"], ["Balance", "Stand still"]] }),
      U("Throw and catch", "Aim, throw and catch.", ["Throw into a basket", "Catch a bounce", "Pass to a friend"], [10, 18],
        ["Catch a ball bounced once"],
        { symbol: "🏀", word: "Catch", summary: "Ball skills.", cards: [["Aim", "Look at the basket"], ["Throw", "Swing arm gently"], ["Catch", "Hands ready"]] }),
      U("Lace and thread", "Fine motor control.", ["Thread beads", "Lace a card", "Button up"], [19, 27],
        ["Thread five beads"],
        { symbol: "🧵", word: "Thread", summary: "Match fine-motor tools.", match: [["Beads", "📿"], ["Lace", "👟"], ["Button", "🔘"]], memory: true }),
      U("Team games", "Take turns and play as a team.", ["Follow the leader", "Relay with a ball", "Fair play"], [28, 36],
        ["Take part in a team game fairly"],
        { symbol: "🏁", word: "Team", summary: "Fair play cards.", cards: [["Wait", "Take turns"], ["Cheer", "Cheer for friends"], ["Fair", "Play by the rules"]] }),
    ],
  },
};

export const EARLY_PACK: Record<EarlyLevel, Partial<Record<EarlySubjectKey, PackUnit[]>>> = { ...BASE_PACK, prep: PREP_PACK, class1: CLASS1_PACK, class2: CLASS2_PACK, class3: CLASS3_PACK, class4: CLASS4_PACK, class5: CLASS5_PACK, class6: CLASS6_PACK, class7: CLASS7_PACK, class8: CLASS8_PACK, class9: CLASS9_PACK, class10: CLASS10_PACK, class11: CLASS11_PACK, class12: CLASS12_PACK };

/** The usual source for each starter subject: international series for core subjects, national curriculum for local ones. */
export const CURRICULUM_SOURCES = ["Cambridge", "Oxford", "Federal (SNC)", "Punjab (PCTB)", "Sindh", "KP", "Balochistan", "School's own"] as const;
export function defaultSourceFor(key: EarlySubjectKey): string {
  if (key === "english" || key === "math" || key === "science" || key === "computer" || key === "physics" || key === "chemistry" || key === "biology") return "Cambridge";
  if (key === "urdu" || key === "islamiat" || key === "social") return "Federal (SNC)";
  return "School's own";
}
