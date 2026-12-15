// Initial Sinner's Cup content and default settings. Loaded into the Content database once, on first start.
// After that, everything is managed in the admin dashboard (/admin).
//
// Content kinds:
//   confession  card 4: "Never have I ever …" statement (stored WITHOUT the opener), guilty drinks
//   truth       card 7: Truth or Drink question for the drawer
//   trivia      card 9: Track ID multiple choice question, correct option FIRST (shuffled at play time)
//   category    card 10: Genre Bomb category, name things until the bomb blows
//   rule        card J: house rule suggestions the drawer can pick instead of typing
import { SEED_CONFESSIONS, SEED_TRIVIA } from "./seed-data";

export type Kind = "confession" | "truth" | "trivia" | "category" | "rule";
export const KINDS: Kind[] = ["confession", "truth", "trivia", "category", "rule"];

export interface Settings {
  sips: {
    you: number; // card 2: the player the drawer picks
    me: number; // card 3: the drawer
    confession: number; // card 4: every guilty player
    group: number; // cards 5 + 6 and the Afterhours waterfall: everyone who drinks
    truth: number; // card 7: the drawer if they pick "drink"
    trivia: number; // card 9: wrong answer = drawer drinks, right answer = drawer gives these out
    bomb: number; // card 10: whoever holds the bomb when it blows
    cup: number; // 4th king drinks the Sinner's Cup
    redemptionFail: number; // extra sips on top of the cup when the redemption is voted down
  };
  timers: {
    drawSeconds: number;
    pickSeconds: number;
    answerSeconds: number;
    checkSeconds: number;
    truthSeconds: number;
    quizSeconds: number;
    bombMinSeconds: number;
    bombMaxSeconds: number;
    ruleSeconds: number;
    cupSeconds: number;
    voteSeconds: number;
    resultSeconds: number;
    afterhoursSeconds: number;
  };
  game: { minPlayers: number; maxPlayers: number };
}

export const DEFAULT_SETTINGS: Settings = {
  sips: { you: 2, me: 3, confession: 1, group: 1, truth: 2, trivia: 2, bomb: 2, cup: 5, redemptionFail: 3 },
  timers: {
    drawSeconds: 45, pickSeconds: 30, answerSeconds: 25, checkSeconds: 15, truthSeconds: 60, quizSeconds: 25,
    bombMinSeconds: 20, bombMaxSeconds: 45, ruleSeconds: 75, cupSeconds: 30, voteSeconds: 30, resultSeconds: 9, afterhoursSeconds: 25,
  },
  game: { minPlayers: 2, maxPlayers: 12 },
};

// The four kings each pour one part of the Sinner's Cup. Named after the Sin Libre cocktail from the shop.
export const CUP_INGREDIENTS = [
  { name: "Sarti Rosa", color: "#fc048c" },
  { name: "Prosecco", color: "#ffe9a8" },
  { name: "Wildberry Tonic", color: "#b0127a" },
  { name: "Lime & Sin", color: "#00e0ff" },
];

export const SEED_TRUTHS: string[] = [
  "Who in this room would you kiss tonight if nobody ever found out?",
  "What's the most embarrassing thing on your phone right now?",
  "When did you last lie to someone in this room, and about what?",
  "What's the wildest place you've ever hooked up?",
  "Which ex do you still check on Instagram?",
  "What's the longest you've ever stayed out without going home?",
  "What's a secret you've never told your best friend?",
  "Who here would you trust least with your phone unlocked?",
  "What's the worst thing you've done at an afterparty?",
  "What's your most shameful guilty-pleasure song?",
  "Have you ever been rejected by a bouncer? Which club, and why do you think?",
  "What's the most money you've spent in one night out?",
  "Who was your last text to, and what did it say?",
  "What's the pettiest reason you've ever ended things with someone?",
  "What's one thing you'd never want your parents to know about your nights out?",
  "What's your worst dating app story?",
  "Have you ever pretended to be someone else to get into a party?",
  "Which person in this room would survive longest at an afterhours?",
  "What's the strangest thing you've done for a crush?",
  "What's the last thing you googled that you'd be embarrassed to show us?",
  "What's your biggest red flag?",
  "Who in this room do you think has the best kiss? Guess.",
  "What's a rumor about you that's actually true?",
  "Have you ever ghosted someone in this room?",
  "What's the most awkward place you've woken up after a party?",
  "What's your go-to excuse to leave a date early?",
  "What's the worst outfit you've ever worn to a club?",
  "Have you ever cried in a club? Why?",
  "What's one thing you'd change about the person to your left?",
  "Who here would you call if you had to hide a body?",
  "What's the dumbest thing you've done to impress someone?",
  "Have you ever stolen something from a club or bar?",
  "What's your most toxic trait on a night out?",
  "Who was your first celebrity crush, honestly?",
  "What's the most unhinged message you've sent drunk?",
  "Have you ever had a crush on a friend's partner?",
  "What's your body count, rounded to the nearest five?",
  "What's the last lie you told to get out of plans?",
  "Which DJ would you most like to go home with?",
  "What's the worst hangover you've ever had, and what caused it?",
  "If you had to date someone in this room, who would it be?",
  "What's the most expensive thing you've broken and never admitted?",
  "Have you ever read your partner's messages?",
  "What's the weirdest thing that turns you on?",
  "What's the most embarrassing nickname you've ever had?",
  "Have you ever faked liking a gift? Which one?",
  "What's one thing you've done that you hope nobody here finds out?",
  "What's the longest you've gone without showering?",
  "Who in this room do you think talks about you behind your back?",
  "What's your most irrational fear?",
  "Have you ever been caught doing something you shouldn't in a darkroom or bathroom?",
  "What's the most shameless thing you've done for free drinks?",
  "What's the worst thing you've said about someone in this room?",
  "What do you actually think of the music I'm playing tonight?",
  "What's your secret talent nobody here knows about?",
  "Have you ever pretended to be drunker than you were? Why?",
  "What's your worst habit in bed?",
  "Who here would make the worst roommate, and why?",
  "Which song would play at your funeral?",
  "What's the most chaotic thing you've done on a Sunday at a club?",
];

export const SEED_CATEGORIES: string[] = [
  "Berlin clubs", "Techno DJs", "Trance anthems", "Cocktails", "Shots", "Words that rhyme with 'sin'", "Dating apps",
  "Things you find on a club floor", "Excuses to leave a party", "Sex positions", "Festival names", "Hangover cures",
  "Things in a bouncer's head", "Euro dance hits", "Song titles with 'love'", "Late-night foods", "Berlin U-Bahn stations",
  "Pickup lines", "Drag queens", "Things you'd hide from your mom", "Fetish wear", "Record labels", "Drinking games",
  "Spirits and liquors", "Beers", "Things that are pink", "Miami icons", "Things on a beach", "Casino games",
  "Famous couples", "Places to make out", "Synths and drum machines", "Words for being drunk", "Hip-hop artists",
  "Reality TV shows", "Emoji you'd use in a flirt", "Things that come in pairs", "Fruits", "Car brands", "Board games",
  "Pop divas", "Club drinks without alcohol", "Things you lose on a night out", "Afterparty snacks", "Sneaker brands",
  "German swear words", "Cities with great nightlife", "Things a DJ says on the mic", "Sins", "Tattoo ideas",
];

export const SEED_RULES: string[] = [
  "No first names. Say a name, drink.",
  "No pointing. Point, drink.",
  "Drink with your weak hand only.",
  "Say 'sin in paradise' before every sip.",
  "Nobody says 'drink'. Say it, drink.",
  "Everyone who swears drinks.",
  "Thumb on the table: last one to copy the thumb master drinks.",
  "Talk only in English with a German accent.",
  "Before drinking, toast the person to your right.",
  "No phones on the table. Touch it outside your turn, drink.",
  "Compliment the drawer before every card.",
  "Laugh at your own joke, drink.",
  "Every time a song changes, the last one to raise their glass drinks.",
  "No saying 'yes' or 'no'.",
  "Whoever touches their hair drinks.",
  "Call the host 'Your Majesty'.",
  "Everyone talks like an 80s TV detective.",
  "Each sip needs a pose for an imaginary camera.",
  "Whoever checks the time drinks.",
  "Every 'I' becomes 'we'.",
];

export interface SeedItem { kind: Kind; text: string; data?: unknown }

export function seedItems(): SeedItem[] {
  return [
    ...SEED_CONFESSIONS.map((c) => ({ kind: "confession" as const, text: c.text, data: { deck: c.deck } })),
    ...SEED_TRUTHS.map((text) => ({ kind: "truth" as const, text })),
    ...SEED_TRIVIA.map((t) => ({ kind: "trivia" as const, text: t.q, data: { o: t.o, x: t.x, cat: t.cat } })),
    ...SEED_CATEGORIES.map((text) => ({ kind: "category" as const, text })),
    ...SEED_RULES.map((text) => ({ kind: "rule" as const, text })),
  ];
}
