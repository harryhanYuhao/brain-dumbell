export const categories = [
  {
    id: "memory",
    name: "Memory",
    blurb: "Hold more in mind, for longer.",
  },
  {
    id: "attention",
    name: "Attention & control",
    blurb: "Focus on what matters and ignore what doesn't.",
  },
  {
    id: "speed",
    name: "Speed & timing",
    blurb: "React faster and keep a steady inner clock.",
  },
  {
    id: "reasoning",
    name: "Reasoning",
    blurb: "Numbers, patterns and shapes in your head.",
  },
  {
    id: "language",
    name: "Language",
    blurb: "Find the hidden links between words and untangle tricky sentences.",
  },
  {
    id: "coordination",
    name: "Coordination",
    blurb: "Get both hands, and your eyes, working as one.",
  },
] as const;

export type CategoryId = (typeof categories)[number]["id"];

export type Exercise = {
  href: string;
  name: string;
  tagline: string;
  description: string;
  icon: string;
  category: CategoryId;
  /** Recently added: the home page cards say so. */
  isNew?: boolean;
};

export const exercises: Exercise[] = [
  {
    href: "/n-back",
    name: "N-Back",
    tagline: "Working memory",
    description:
      "Spot when a square, or a spoken letter in dual mode, matches the one N steps back. It levels up as you improve.",
    icon: "N",
    category: "memory",
  },
  {
    href: "/corsi",
    name: "Corsi Blocks",
    tagline: "Spatial memory span",
    description:
      "Watch blocks light up, then tap them back in order, or in reverse if you're brave. The sequence grows until you slip.",
    icon: "▦",
    category: "memory",
  },
  {
    href: "/pattern-memory",
    name: "Pattern Memory",
    tagline: "Visual memory",
    description:
      "A pattern of tiles lights up for a moment. Tap them all back. Every level adds a tile and the grid keeps growing.",
    icon: "▚",
    category: "memory",
  },
  {
    href: "/pairs",
    name: "Memory Pairs",
    tagline: "Visual recall",
    description:
      "The classic card game. Flip two cards at a time and find every matching pair in as few moves as you can.",
    icon: "🂠",
    category: "memory",
  },
  {
    href: "/snapshot",
    name: "Colour Snapshot",
    tagline: "Visual working memory",
    description:
      "Coloured squares flash for a quarter of a second, then one comes back. Same colour, or changed? Measures how much you take in at a single glance.",
    icon: "◧",
    category: "memory",
  },
  {
    href: "/hidden-pattern",
    name: "Hidden Pattern",
    tagline: "Implicit learning",
    description:
      "Press the key for whichever lamp lights up, as fast as you can. Hidden in the stream is a pattern your fingers learn before you notice it, and the game measures how much.",
    icon: "∷",
    category: "memory",
  },
  {
    href: "/stroop",
    name: "Stroop Clash",
    tagline: "Impulse control",
    description:
      "The word says RED but the ink is blue. Name the ink, not the word, and see how much a clashing word slows you down.",
    icon: "Aa",
    category: "attention",
  },
  {
    href: "/flanker",
    name: "Flanker Arrows",
    tagline: "Selective attention",
    description:
      "Which way does the middle arrow point? Easy, until its neighbours point the other way.",
    icon: "⇇",
    category: "attention",
  },
  {
    href: "/go-no-go",
    name: "Go / No-Go",
    tagline: "Response inhibition",
    description:
      "Hit GO as fast as you can, but freeze on STOP. Speed builds a habit; this game tests your brakes.",
    icon: "✋",
    category: "attention",
  },
  {
    href: "/schulte",
    name: "Schulte Table",
    tagline: "Focus & visual search",
    description:
      "Find the numbers in order on a scrambled grid as fast as you can. Start at 3 × 3 and work up to 9 × 9.",
    icon: "#",
    category: "attention",
  },
  {
    href: "/tracking",
    name: "Object Tracking",
    tagline: "Divided attention",
    description:
      "A few dots light up, then the whole swarm starts moving. Keep track of the ones that lit up as every level gets faster.",
    icon: "∴",
    category: "attention",
  },
  {
    href: "/rapid-stream",
    name: "Rapid Stream",
    tagline: "Attentional blink",
    description:
      "Letters race past ten a second with two digits hidden among them. Catch both, and see the blind spot that opens just after the first.",
    icon: "»",
    category: "attention",
  },
  {
    href: "/spot-the-change",
    name: "Spot the Change",
    tagline: "Change blindness",
    description:
      "Two versions of a scene flicker back and forth with one difference between them. Find it. It can take far longer than you'd believe.",
    icon: "◐",
    category: "attention",
  },
  {
    href: "/reaction",
    name: "Reaction Time",
    tagline: "Raw reflexes",
    description:
      "Wait for green to turn red, then click as fast as you can. Too early and it doesn't count. Five rounds, one average.",
    icon: "⚡",
    category: "speed",
  },
  {
    href: "/symbol-digit",
    name: "Symbol Digit",
    tagline: "Processing speed",
    description:
      "Match symbols to digits using a key, as many as you can before time runs out. Based on a standard clinical test.",
    icon: "◇",
    category: "speed",
  },
  {
    href: "/trails",
    name: "Trail Making",
    tagline: "Task switching",
    description:
      "Join scattered circles in order: 1-2-3, or alternating 1-A-2-B in Part B. The switching is the hard part.",
    icon: "⤳",
    category: "speed",
  },
  {
    href: "/time-sense",
    name: "Time Sense",
    tagline: "Interval timing",
    description:
      "Stop the hidden clock at exactly 5 seconds. Find out whether your inner clock runs fast or slow.",
    icon: "⏱",
    category: "speed",
  },
  {
    href: "/flash-field",
    name: "Flash Field",
    tagline: "Useful field of view",
    description:
      "Catch a ring in the centre and a star at the edge from one brief flash. The flashes shrink as you improve, like the speed training in the ACTIVE study.",
    icon: "✷",
    category: "speed",
  },
  {
    href: "/calculation",
    name: "Quick Maths",
    tagline: "Mental arithmetic",
    description:
      "Race the clock on mental arithmetic. Choose the digits, operations (+ − × ÷ and powers), integers, decimals or fractions, and the time limit.",
    icon: "±",
    category: "reasoning",
  },
  {
    href: "/series",
    name: "Number Series",
    tagline: "Pattern reasoning",
    description:
      "2, 5, 9, 14, … what comes next? Crack the rule behind each sequence, from simple steps to interleaved series.",
    icon: "…",
    category: "reasoning",
  },
  {
    href: "/rotation",
    name: "Mental Rotation",
    tagline: "Spatial reasoning",
    description:
      "Is the shape on the right the same one turned around, or its mirror image? Spin it in your head to find out.",
    icon: "↻",
    category: "reasoning",
  },
  {
    href: "/tower",
    name: "Tower of London",
    tagline: "Planning ahead",
    description:
      "Rearrange coloured balls on three pegs to match a goal in as few moves as possible. Plan the whole route first, or try it without moving a thing.",
    icon: "♜",
    category: "reasoning",
  },
  {
    href: "/number-sense",
    name: "Number Sense",
    tagline: "Approximate number",
    description:
      "Two clouds of dots flash up, too briefly to count. Which has more? Tests the gut feel for quantity you use before you ever count.",
    icon: "≷",
    category: "reasoning",
  },
  {
    href: "/matrix",
    name: "Matrix Logic",
    tagline: "Fluid reasoning",
    description:
      "Work out the rules running along every row of a 3×3 grid and fill in the missing piece: pick it from eight, or build it yourself. Starts with one rule and ends with four.",
    icon: "⊞",
    category: "reasoning",
  },
  {
    href: "/paper-folding",
    name: "Fold & Punch",
    tagline: "Spatial visualization",
    description:
      "Follow a sheet of paper as it's folded and punched, then mark where every hole lands once it's opened out. Hard mode folds diagonally.",
    icon: "◸",
    category: "reasoning",
  },
  {
    href: "/two-hands",
    name: "Two Hands",
    tagline: "Bimanual coordination",
    description:
      "A red arrow for your left hand on W A S D, a blue one for your right on the arrow keys. Clear both, get a new pair, and keep going until time runs out.",
    icon: "⇄",
    category: "coordination",
  },
  {
    href: "/twin-lanes",
    name: "Twin Lanes",
    tagline: "Split attention",
    description:
      "Two cars, two hands, four lanes. Catch the circles and dodge the squares on both sides at once as the road speeds up.",
    icon: "⇉",
    category: "coordination",
  },
  {
    href: "/twin-steer",
    name: "Twin Steer",
    tagline: "Parallel control",
    description:
      "Drive a red dot with W A S D and a blue dot with the arrow keys at the same time, collecting rings without crashing them together.",
    icon: "◎",
    category: "coordination",
  },
  {
    href: "/two-snakes",
    name: "Two Snakes",
    tagline: "Dual steering",
    description:
      "Classic snake, twice over. Steer a red snake with W A S D and a blue one with the arrow keys, each on its own board, and keep both alive as they grow.",
    icon: "≈",
    category: "coordination",
  },
  {
    href: "/polyrhythm",
    name: "Polyrhythm",
    tagline: "Independent timing",
    description:
      "Tap 2 against 3, or 3 against 4, one rhythm per hand. Your hands want to sync up; keep them apart.",
    icon: "♩",
    category: "coordination",
  },
  {
    href: "/split-rules",
    name: "Split Rules",
    tagline: "Divided thinking",
    description:
      "Left hand: is the number odd or even? Right hand: is the letter a vowel? Answer both at once, even when the cards swap sides.",
    icon: "½",
    category: "coordination",
  },
  {
    href: "/chords",
    name: "Key Chords",
    tagline: "Simultaneity",
    description:
      "Strike a left-hand and a right-hand letter at exactly the same moment. Find out which hand jumps the gun.",
    icon: "⌨",
    category: "coordination",
  },
  {
    href: "/shopping-list",
    name: "Shopping List",
    tagline: "Verbal memory",
    description:
      "Grocery items flash past one at a time, then you pick them out of a grid salted with items you never saw. Pick exactly as many as were shown, and every wrong pick costs you one.",
    icon: "🛒",
    category: "memory",
  },
  {
    href: "/vigilance",
    name: "Vigilance",
    tagline: "Sustained attention",
    description:
      "A marker steps around a ring, one position a tick, and now and then skips one. Press the moment it does, and the ring answers back at once — caught, wrong step, or slipped past. Wrong presses cancel catches, so hold your nerve.",
    icon: "◔",
    category: "attention",
  },
  {
    href: "/code-breaker",
    name: "Code Breaker",
    tagline: "Deductive logic",
    description:
      "Crack a hidden row of coloured pegs from clues that only say how many are in place and how many are the right colour in the wrong place. Rule possibilities out and the code falls out.",
    icon: "⌾",
    category: "reasoning",
  },
  {
    href: "/gem-hunt",
    name: "Gem Hunt",
    tagline: "Spatial working memory",
    description:
      "Open chests to find a hidden gem, then the next, and the next. Each chest gives up a gem only once, so remember where you've already struck lucky. Modelled on the CANTAB spatial working memory test.",
    icon: "◆",
    category: "memory",
    isNew: true,
  },
  {
    href: "/juggle",
    name: "Juggle",
    tagline: "Memory under load",
    description:
      "Check a quick sum, glimpse a letter, check another sum… then recall the letters in order. Operation span, the lab classic behind it, tracks reasoning ability far better than plain memory span.",
    icon: "≟",
    category: "memory",
    isNew: true,
  },
  {
    href: "/homeward",
    name: "Homeward",
    tagline: "Sense of direction",
    description:
      "Walk a few legs across an empty field, then point back to where you started. Path integration, the skill it tests, is one of the first to falter in Alzheimer's disease.",
    icon: "⌂",
    category: "memory",
    isNew: true,
  },
  {
    href: "/card-sort",
    name: "Card Sort",
    tagline: "Cognitive flexibility",
    description:
      "Sort each card by colour, shape or number, but nobody tells you which. Work the rule out from right and wrong, then notice when it secretly changes. The Wisconsin card sort, as a game.",
    icon: "♠",
    category: "attention",
    isNew: true,
  },
  {
    href: "/look-away",
    name: "Look Away",
    tagline: "Gaze control",
    description:
      "A flash on one side tugs at your eyes; the arrow you need appears on the other side for a split second. Resist the pull, look the other way, and say where it pointed.",
    icon: "◉",
    category: "attention",
    isNew: true,
  },
  {
    href: "/arrival-time",
    name: "Arrival Time",
    tagline: "Motion prediction",
    description:
      "A ball glides into a tunnel. Press the instant it reaches the finish line you can't see. The same prediction you lean on to cross a road or catch a ball.",
    icon: "⇥",
    category: "speed",
    isNew: true,
  },
  {
    href: "/target-tap",
    name: "Target Tap",
    tagline: "Aimed movement",
    description:
      "Hit each target as it lights up around the ring, fast but accurate. Scored in bits per second with Fitts' law, the measure engineers use to compare mice and touchscreens.",
    icon: "⊕",
    category: "speed",
    isNew: true,
  },
  {
    href: "/number-line",
    name: "Number Line",
    tagline: "Number magnitude",
    description:
      "Where does 728 go on a line from 0 to 1,000? Tap the spot. Simple, yet how precisely you place numbers predicts maths achievement remarkably well. Hard mode uses fractions.",
    icon: "↔",
    category: "reasoning",
    isNew: true,
  },
  {
    href: "/block-design",
    name: "Block Design",
    tagline: "Spatial construction",
    description:
      "Rebuild a red-and-white pattern from blocks that are solid or split on the diagonal. The pattern shows no seams between blocks, and finding them is the trick. Part of every Wechsler IQ test since 1939.",
    icon: "◩",
    category: "reasoning",
    isNew: true,
  },
  {
    href: "/missing-link",
    name: "Missing Link",
    tagline: "Creative insight",
    description:
      "Flower, glasses, burn… what one word goes with all three? (Sun.) Find the link before the clock runs out. The answer tends to arrive all at once, in a flash of insight.",
    icon: "🔗",
    category: "language",
    isNew: true,
  },
  {
    href: "/letter-logic",
    name: "Letter Logic",
    tagline: "Verbal reasoning",
    description:
      "“B is not preceded by A.” Does BA fit? Untangle sentence after sentence against the clock. Based on Baddeley's three-minute reasoning test, first used on deep-sea divers.",
    icon: "AB",
    category: "language",
    isNew: true,
  },
  {
    href: "/mirror-trace",
    name: "Mirror Trace",
    tagline: "Motor learning",
    description:
      "Trace a star while the pen moves in mirror image. Your hand rebels, then quietly learns: the skill the amnesic patient H.M. got better at for days without remembering ever trying it.",
    icon: "☆",
    category: "coordination",
    isNew: true,
  },
];
