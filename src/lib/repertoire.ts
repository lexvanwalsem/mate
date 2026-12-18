// A small repertoire of popular openings to learn and practise: the main line, the idea, plans and the trap to know.
import { L } from "./lessons";
import { Side } from "./stats";

export interface RepertoireOpening {
  id: string;
  name: string; // the opening's usual (English) name
  eco: string;
  side: Side; // the side you play
  moves: string[]; // main line in SAN, from the start position
  idea: L;
  plans: L[];
  watch: L; // the classic mistake or trap
  /** Main-line moves whose reason the general rules cannot see, by half-move index. */
  notes?: Record<number, L>;
}

const line = (s: string) => s.split(" ");

export const REPERTOIRE: RepertoireOpening[] = [
  {
    id: "italian",
    name: "Italian Game",
    eco: "C50",
    side: "white",
    moves: line("e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O"),
    idea: {
      en: "Quick development: the knight hits e5, the bishop on c4 aims at f7, the weakest square near Black's king.",
      nl: "Snel ontwikkelen: het paard valt e5 aan, de loper op c4 mikt op f7, het zwakste veld bij de zwarte koning.",
    },
    plans: [
      { en: "Build slowly with c3 and d3, castle, then prepare d4.", nl: "Bouw rustig op met c3 en d3, rokeer, en bereid dan d4 voor." },
      { en: "Bring a knight to g3 via d2 and f1.", nl: "Breng een paard via d2 en f1 naar g3." },
      { en: "Put a rook on e1 to support the centre.", nl: "Zet een toren op e1 om het centrum te steunen." },
    ],
    watch: {
      en: "Do not grab with Ng5 and Nxf7 too early: if the attack fails, you are a piece down.",
      nl: "Ga niet te vroeg voor Ng5 en Nxf7: lukt de aanval niet, dan sta je een stuk achter.",
    },
  },
  {
    id: "ruy",
    name: "Ruy Lopez",
    eco: "C84",
    side: "white",
    moves: line("e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O"),
    idea: {
      en: "The bishop pressures the knight that defends e5. Slow, rich play that grandmasters have trusted for centuries.",
      nl: "De loper zet druk op het paard dat e5 verdedigt. Rustig, rijk spel waar grootmeesters al eeuwen op vertrouwen.",
    },
    plans: [
      { en: "Keep the bishop with Ba4 and Bb3 when Black chases it.", nl: "Houd de loper met Ba4 en Bb3 als zwart hem wegjaagt." },
      { en: "Play c3 and h3, then d4 to take the centre.", nl: "Speel c3 en h3, dan d4 om het centrum te nemen." },
      { en: "Reroute the queen's knight: Nbd2, Nf1, Ng3.", nl: "Breng het damepaard om: Nbd2, Nf1, Ng3." },
    ],
    watch: {
      en: "Bxc6 followed by Nxe5 does not win a pawn yet in the early lines: Black takes it back with ...Qd4 or ...Qg5.",
      nl: "Bxc6 en dan Nxe5 wint in de vroege lijnen nog geen pion: zwart pakt hem terug met ...Qd4 of ...Qg5.",
    },
  },
  {
    id: "london",
    name: "London System",
    eco: "D02",
    side: "white",
    moves: line("d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O Bd3"),
    idea: {
      en: "A solid set-up you can play against almost anything: bishop out to f4 first, then pawns on c3, d4 and e3.",
      nl: "Een stevige opstelling die je tegen bijna alles kunt spelen: eerst de loper naar f4, dan pionnen op c3, d4 en e3.",
    },
    plans: [
      { en: "Develop the bishop to f4 before playing e3, otherwise it is locked in.", nl: "Ontwikkel de loper naar f4 vóór e3, anders zit hij opgesloten." },
      { en: "Knight to e5, often backed by f4, for a kingside attack.", nl: "Paard naar e5, vaak gesteund door f4, voor een aanval op de koningsvleugel." },
      { en: "Swap Black's dark bishop with Bg3 when it comes to d6.", nl: "Ruil de zwarte donkere loper met Bg3 als hij naar d6 komt." },
    ],
    watch: {
      en: "Watch ...Qb6: it hits b2. Answer with Qb3 or Qc2 instead of leaving the pawn.",
      nl: "Let op ...Qb6: die valt b2 aan. Antwoord met Qb3 of Qc2 in plaats van de pion te laten hangen.",
    },
  },
  {
    id: "queens-gambit",
    name: "Queen's Gambit",
    eco: "D53",
    side: "white",
    moves: line("d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4"),
    idea: {
      en: "White offers the c-pawn to pull Black's d-pawn away from the centre. It is not a real gambit: the pawn comes back.",
      nl: "Wit biedt de c-pion aan om de zwarte d-pion uit het centrum te lokken. Het is geen echt gambiet: de pion komt terug.",
    },
    plans: [
      { en: "Pin the knight with Bg5 and build up with e3, Nf3, Bd3.", nl: "Pen het paard met Bg5 en bouw op met e3, Nf3, Bd3." },
      { en: "Use the open c-file for a rook.", nl: "Gebruik de open c-lijn voor een toren." },
      { en: "A minority attack with b4 and b5 against Black's queenside.", nl: "Een minderheidsaanval met b4 en b5 tegen de zwarte damevleugel." },
    ],
    watch: {
      en: "After ...dxc4 do not hang on to the pawn with b3 or b4: play e3 and Bxc4, it comes back on its own.",
      nl: "Na ...dxc4 hoef je de pion niet met b3 of b4 vast te houden: speel e3 en Bxc4, hij komt vanzelf terug.",
    },
  },
  {
    id: "scotch",
    name: "Scotch Game",
    eco: "C45",
    side: "white",
    moves: line("e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4"),
    idea: {
      en: "Open the centre at once with d4: free, active pieces and fewer long theory lines than the Ruy Lopez.",
      nl: "Open meteen het centrum met d4: vrije, actieve stukken en minder lange theorie dan de Spaanse opening.",
    },
    plans: [
      { en: "Take back on d4 with the knight and develop quickly.", nl: "Sla op d4 terug met het paard en ontwikkel snel." },
      { en: "Push e5 to chase Black's knight from f6.", nl: "Speel e5 om het zwarte paard van f6 te jagen." },
      { en: "Castle short and use the open lines for the rooks.", nl: "Rokeer kort en gebruik de open lijnen voor de torens." },
    ],
    watch: {
      en: "Against ...Bc5, watch the d4 knight: it can be pinned and hit twice. Be3 or Nb3 keeps it safe.",
      nl: "Tegen ...Bc5 let je op het paard op d4: dat kan gepend en twee keer aangevallen worden. Be3 of Nb3 houdt het veilig.",
    },
  },
  {
    id: "caro-kann",
    name: "Caro-Kann Defense",
    eco: "B18",
    side: "black",
    moves: line("e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7"),
    notes: {
      11: {
        en: "h6 gives the bishop a way out: after h5 it can go to h7 instead of being trapped.",
        nl: "h6 geeft de loper een uitweg: na h5 kan hij naar h7 in plaats van opgesloten te raken.",
      },
    },
    idea: {
      en: "A solid answer to 1.e4: ...c6 prepares ...d5, and the light bishop gets out before ...e6 locks it in.",
      nl: "Een stevig antwoord op 1.e4: ...c6 bereidt ...d5 voor, en de witte loper komt naar buiten vóór ...e6 hem opsluit.",
    },
    plans: [
      { en: "Develop the bishop to f5 or g4 before playing ...e6.", nl: "Ontwikkel de loper naar f5 of g4 vóór je ...e6 speelt." },
      { en: "Then ...e6, ...Nd7, ...Ngf6 and castle.", nl: "Daarna ...e6, ...Nd7, ...Ngf6 en rokeren." },
      { en: "Strike back at the centre later with ...c5.", nl: "Sla later terug in het centrum met ...c5." },
    ],
    watch: {
      en: "In the main line, ...h6 against h4 is needed: without it h5 traps the bishop on g6.",
      nl: "In de hoofdlijn is ...h6 tegen h4 nodig: zonder die zet sluit h5 de loper op g6 op.",
    },
  },
  {
    id: "sicilian-dragon",
    name: "Sicilian Defense: Dragon Variation",
    eco: "B70",
    side: "black",
    moves: line("e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O"),
    idea: {
      en: "The sharpest answer to 1.e4. The bishop on g7 breathes fire down the long diagonal, the dragon's tail.",
      nl: "Het scherpste antwoord op 1.e4. De loper op g7 spuwt vuur over de lange diagonaal, de staart van de draak.",
    },
    plans: [
      { en: "Fianchetto with ...g6 and ...Bg7, castle short.", nl: "Fianchetteer met ...g6 en ...Bg7, rokeer kort." },
      { en: "Attack on the queenside: ...Rc8, ...Ne5, ...Nc4 and ...b5.", nl: "Val aan op de damevleugel: ...Rc8, ...Ne5, ...Nc4 en ...b5." },
      { en: "Use the half-open c-file, often with an exchange sacrifice on c3.", nl: "Gebruik de halfopen c-lijn, vaak met een kwaliteitsoffer op c3." },
    ],
    watch: {
      en: "White often castles long and pushes h4-h5: open lines against your king fast, every tempo counts.",
      nl: "Wit rokeert vaak lang en speelt h4-h5: open snel lijnen tegen zijn koning, elk tempo telt.",
    },
  },
  {
    id: "french",
    name: "French Defense",
    eco: "C13",
    side: "black",
    moves: line("e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O"),
    idea: {
      en: "Black lets White take space and then hits the pawn chain at its base with ...c5 and ...f6.",
      nl: "Zwart laat wit ruimte nemen en valt de pionnenketen daarna aan de basis aan met ...c5 en ...f6.",
    },
    plans: [
      { en: "Attack d4 with ...c5, ...Nc6 and ...Qb6.", nl: "Val d4 aan met ...c5, ...Nc6 en ...Qb6." },
      { en: "Undermine e5 with ...f6.", nl: "Ondermijn e5 met ...f6." },
      { en: "Find a good square for the light bishop, the problem piece: ...b6 and ...Ba6.", nl: "Zoek een goed veld voor de witte loper, het probleemstuk: ...b6 en ...Ba6." },
    ],
    watch: {
      en: "Do not castle into a strong attack: after Bd3 and Qh5 the bishop sacrifice on h7 is a classic.",
      nl: "Rokeer niet in een sterke aanval: na Bd3 en Qh5 is het loperoffer op h7 een klassieker.",
    },
  },
  {
    id: "scandinavian",
    name: "Scandinavian Defense",
    eco: "B01",
    side: "black",
    moves: line("e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bc4 e6 Bd2 c6"),
    idea: {
      en: "Hit e4 right away with ...d5. Easy to learn: you choose the structure from the first move.",
      nl: "Val e4 direct aan met ...d5. Makkelijk te leren: jij kiest de structuur vanaf de eerste zet.",
    },
    plans: [
      { en: "Put the queen on a5, out of the way of White's pieces.", nl: "Zet de dame op a5, uit de weg van de witte stukken." },
      { en: "Develop the bishop to f5 or g4, then ...e6 and ...c6.", nl: "Ontwikkel de loper naar f5 of g4, daarna ...e6 en ...c6." },
      { en: "Castle short and play ...Nbd7 for a solid position.", nl: "Rokeer kort en speel ...Nbd7 voor een stevige stelling." },
    ],
    watch: {
      en: "With the queen on a5, watch Nd5 and Bd2 discovered attacks on her. ...c6 takes d5 away.",
      nl: "Met de dame op a5 moet je opletten voor Nd5 en aftrekaanvallen met Bd2. ...c6 neemt d5 weg.",
    },
  },
  {
    id: "qgd",
    name: "Queen's Gambit Declined",
    eco: "D61",
    side: "black",
    moves: line("d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7"),
    idea: {
      en: "Against 1.d4 2.c4, keep the pawn on d5 and defend it with ...e6. Very solid, a favourite of world champions.",
      nl: "Tegen 1.d4 2.c4 houd je de pion op d5 en verdedig je hem met ...e6. Heel stevig, geliefd bij wereldkampioenen.",
    },
    plans: [
      { en: "Develop calmly: ...Nf6, ...Be7, ...O-O, ...Nbd7.", nl: "Ontwikkel rustig: ...Nf6, ...Be7, ...O-O, ...Nbd7." },
      { en: "Free the position with ...c5 or ...dxc4 and ...e5.", nl: "Maak de stelling vrij met ...c5 of ...dxc4 en ...e5." },
      { en: "Swap pieces when you are cramped.", nl: "Ruil stukken als je krap staat." },
    ],
    watch: {
      en: "The Elephant Trap: in some lines ...Nxd5 wins a piece because Bxd8 runs into ...Bb4+.",
      nl: "De Olifantenval: in sommige lijnen wint ...Nxd5 een stuk, omdat Bxd8 tegen ...Bb4+ aanloopt.",
    },
  },
  {
    id: "kings-indian",
    name: "King's Indian Defense",
    eco: "E97",
    side: "black",
    moves: line("d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7"),
    idea: {
      en: "Let White build a big centre, then attack it and the king with ...e5 and ...f5.",
      nl: "Laat wit een groot centrum bouwen en val het daarna samen met de koning aan met ...e5 en ...f5.",
    },
    plans: [
      { en: "Fianchetto and castle first: ...g6, ...Bg7, ...O-O.", nl: "Eerst fianchetteren en rokeren: ...g6, ...Bg7, ...O-O." },
      { en: "Strike with ...e5; when White closes with d5, go ...Nh5 and ...f5.", nl: "Sla toe met ...e5; sluit wit met d5, ga dan voor ...Nh5 en ...f5." },
      { en: "A pawn storm on the kingside: ...f4, ...g5, ...g4.", nl: "Een pionnenstorm op de koningsvleugel: ...f4, ...g5, ...g4." },
    ],
    watch: {
      en: "Do not take on d4 too soon with ...exd4: it gives White the centre for free.",
      nl: "Sla niet te vroeg op d4 met ...exd4: dan krijgt wit het centrum gratis.",
    },
  },
];

export const repertoireById = (id: string) => REPERTOIRE.find((o) => o.id === id);

/**
 * The repertoire opening a game's opening name belongs to, for the side you played, if any
 * ("Queen's Pawn Game: Accelerated London System" -> London System). The longest matching name wins.
 */
export const repertoireFor = (openingName: string | undefined, side?: Side) =>
  openingName
    ? REPERTOIRE.filter((o) => (!side || o.side === side) && openingName.includes(o.name.split(":")[0]))
        .sort((x, y) => y.name.split(":")[0].length - x.name.split(":")[0].length)[0]
    : undefined;
