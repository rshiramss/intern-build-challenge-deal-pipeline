import type { EventType } from "@/domain/deal";
import type { LostReason, Stage } from "@/domain/stages";

/** One dated entry in a deal's history. `daysAgo` counts back from seeding. */
export interface SeedEvent {
  daysAgo: number;
  body: string;
  type?: Exclude<EventType, "STAGE_CHANGE">;
  /** Present when the entry moved the deal. */
  toStage?: Stage;
}

export interface Scenario {
  propertyId: string;
  agentId: "daniel" | "marco";
  seller: string;
  motivation: string;
  offerPrice?: number;
  exitPrice?: number;
  lostReason?: LostReason;
  contract?: {
    signedDaysAgo: number;
    closesInDays: number;
    done?: ("emd" | "inspection" | "title")[];
  };
  nextStep?: { text: string; inDays: number; owner?: string };
  /** Oldest first. The last entry sets how quiet the deal looks. */
  history: SeedEvent[];
}

const move = (daysAgo: number, toStage: Stage, body: string): SeedEvent => ({
  daysAgo,
  toStage,
  body,
});
const log = (daysAgo: number, type: SeedEvent["type"], body: string): SeedEvent => ({
  daysAgo,
  type,
  body,
});

const OVERDUE: Scenario[] = [
  {
    propertyId: "P004",
    agentId: "daniel",
    seller: "Loretta Banks",
    motivation: "Inherited the house, lives out of state",
    offerPrice: 138_000,
    exitPrice: 152_000,
    nextStep: { text: "Follow Up", inDays: -2 },
    history: [
      move(11, "LEAD", "Lead from agent listing"),
      move(8, "EVALUATING", "Loretta wants it gone before spring"),
      log(6, "NOTE", "Walkthrough done. Kitchen and both baths need work"),
      move(2, "OFFER_SENT", "Cash offer at $138,000, 21-day close"),
    ],
  },
  {
    propertyId: "P009",
    agentId: "daniel",
    seller: "Greg Tillman",
    motivation: "Relocating for work next month",
    offerPrice: 262_000,
    exitPrice: 281_000,
    contract: { signedDaysAgo: 5, closesInDays: 20 },
    nextStep: { text: "Send Contract", inDays: 3, owner: "TC" },
    history: [
      move(24, "LEAD", "Partner feed lead"),
      move(22, "EVALUATING", "Roof is 4 years old, comps look strong"),
      move(16, "OFFER_SENT", "Offered $255,000"),
      move(13, "NEGOTIATING", "Greg countered at $270,000"),
      move(5, "UNDER_CONTRACT", "Settled at $262,000. Both sides signed"),
      log(3, "EMAIL", "Sent wire instructions to the buyer for EMD"),
    ],
  },
  {
    propertyId: "P021",
    agentId: "daniel",
    seller: "Yolanda Pruitt",
    motivation: "Behind on taxes, wants a fast close",
    offerPrice: 172_000,
    exitPrice: 196_000,
    nextStep: { text: "Call Seller", inDays: -3 },
    history: [
      move(17, "LEAD", "Legacy list callback"),
      move(15, "EVALUATING", "Good bones, original electrical"),
      move(9, "OFFER_SENT", "Offered $165,000"),
      move(6, "NEGOTIATING", "She countered at $179,000"),
      log(4, "CALL", "Offered $172,000. She is asking her brother"),
    ],
  },
  {
    propertyId: "P025",
    agentId: "daniel",
    seller: "Dennis Okafor",
    motivation: "Tired landlord, last tenant moved out",
    offerPrice: 171_000,
    exitPrice: 189_000,
    contract: { signedDaysAgo: 24, closesInDays: 4, done: ["emd", "inspection"] },
    nextStep: { text: "Chase Title", inDays: 1, owner: "Title" },
    history: [
      move(41, "LEAD", "County records lead"),
      move(38, "EVALUATING", "Vacant, easy access"),
      move(31, "OFFER_SENT", "Offered $171,000"),
      move(24, "UNDER_CONTRACT", "Accepted without a counter"),
      log(21, "MILESTONE", "EMD done"),
      log(17, "MILESTONE", "Inspection done"),
      log(2, "EMAIL", "Title found an old HOA balance, waiting on payoff letter"),
    ],
  },
  {
    propertyId: "P029",
    agentId: "marco",
    seller: "Irene Castellanos",
    motivation: "Downsizing after retirement",
    nextStep: { text: "Walkthrough", inDays: -1 },
    history: [
      move(6, "LEAD", "County records lead"),
      move(4, "EVALUATING", "Both units occupied, needs 24h notice"),
      log(2, "TEXT", "Asked tenants for a walkthrough time"),
    ],
  },
];

const STALE_OR_NO_NEXT_STEP: Scenario[] = [
  {
    propertyId: "P002",
    agentId: "daniel",
    seller: "Curtis Hale",
    motivation: "Said he may sell this year",
    nextStep: { text: "Call Seller", inDays: 3 },
    history: [move(8, "LEAD", "Partner feed lead"), log(6, "CALL", "Left a voicemail")],
  },
  {
    propertyId: "P008",
    agentId: "daniel",
    seller: "Marlene Voss",
    motivation: "House has sat for months",
    offerPrice: 198_000,
    exitPrice: 216_000,
    history: [
      move(20, "LEAD", "Agent listing, 82 days on market"),
      move(18, "EVALUATING", "Foundation looks fine, dated interior"),
      move(12, "OFFER_SENT", "Offered $198,000"),
      log(9, "TEXT", "Marlene said she would think it over"),
    ],
  },
  {
    propertyId: "P015",
    agentId: "daniel",
    seller: "Paul Renner",
    motivation: "Divorce, needs to split proceeds",
    history: [
      move(5, "LEAD", "Partner feed lead"),
      move(3, "EVALUATING", "Paul is flexible on date, firm on price"),
      log(1, "NOTE", "Walkthrough done. Waiting on contractor's repair number"),
    ],
  },
  {
    propertyId: "P023",
    agentId: "daniel",
    seller: "Tasha Whitfield",
    motivation: "Second mortgage, wants out",
    offerPrice: 118_000,
    exitPrice: 139_000,
    nextStep: { text: "Follow Up", inDays: 4 },
    history: [
      move(19, "LEAD", "County records lead"),
      move(17, "EVALUATING", "Mortgage payoff is around $96,000"),
      move(10, "OFFER_SENT", "Offered $112,000"),
      move(5, "NEGOTIATING", "Countered at $124,000. We came up to $118,000"),
    ],
  },
  {
    propertyId: "P030",
    agentId: "marco",
    seller: "Howard Lindqvist",
    motivation: "Estate sale, three heirs",
    offerPrice: 226_000,
    exitPrice: 245_000,
    contract: { signedDaysAgo: 15, closesInDays: 14, done: ["emd", "inspection"] },
    nextStep: { text: "Chase Title", inDays: 5, owner: "Title" },
    history: [
      move(34, "LEAD", "County records lead"),
      move(32, "EVALUATING", "All three heirs agree to sell"),
      move(25, "OFFER_SENT", "Offered $226,000"),
      move(15, "UNDER_CONTRACT", "All heirs signed"),
      log(12, "MILESTONE", "EMD done"),
      log(8, "MILESTONE", "Inspection done"),
    ],
  },
];

const HEALTHY: Scenario[] = [
  {
    propertyId: "P007",
    agentId: "daniel",
    seller: "Angela Moreno",
    motivation: "Job transfer to Denver",
    nextStep: { text: "Walkthrough", inDays: 3 },
    history: [
      move(1, "LEAD", "County records lead"),
      log(0, "CALL", "Good first call. She can show it this week"),
    ],
  },
  {
    propertyId: "P018",
    agentId: "marco",
    seller: "Kevin Strand",
    motivation: "Water damage, no insurance",
    nextStep: { text: "Call Seller", inDays: 3 },
    history: [move(1, "LEAD", "County records lead")],
  },
  {
    propertyId: "P026",
    agentId: "daniel",
    seller: "Bernice Yates",
    motivation: "Managing it from two states away",
    nextStep: { text: "Call Seller", inDays: 4 },
    history: [move(0, "LEAD", "County records lead")],
  },
  {
    propertyId: "P017",
    agentId: "marco",
    seller: "Raymond Fitch",
    motivation: "Wants to cash out both units",
    nextStep: { text: "Walkthrough", inDays: 5 },
    history: [move(2, "LEAD", "Legacy list callback"), log(1, "TEXT", "Sent rent roll request")],
  },
  {
    propertyId: "P001",
    agentId: "daniel",
    seller: "Deborah Sims",
    motivation: "Moving in with her daughter",
    nextStep: { text: "Send Offer", inDays: 3 },
    history: [
      move(6, "LEAD", "Partner feed lead"),
      move(4, "EVALUATING", "Clean house, dated finishes"),
      log(1, "NOTE", "Walkthrough done. $25,000 in repairs looks right"),
    ],
  },
  {
    propertyId: "P011",
    agentId: "daniel",
    seller: "Franklin Adeyemi",
    motivation: "Bought a new house, paying two mortgages",
    nextStep: { text: "Walkthrough", inDays: 4 },
    history: [
      move(3, "LEAD", "Partner feed lead"),
      move(1, "EVALUATING", "Two mortgages, wants to close in 30 days"),
    ],
  },
  {
    propertyId: "P027",
    agentId: "marco",
    seller: "Gloria Penn",
    motivation: "HOA fees keep rising",
    nextStep: { text: "Send Offer", inDays: 3 },
    history: [
      move(7, "LEAD", "County records lead"),
      move(5, "EVALUATING", "Comps support the ARV"),
      log(0, "CALL", "Confirmed the HOA balance is current"),
    ],
  },
  {
    propertyId: "P005",
    agentId: "daniel",
    seller: "Victor Delgado",
    motivation: "Started a renovation and ran out of money",
    offerPrice: 265_000,
    exitPrice: 287_000,
    nextStep: { text: "Follow Up", inDays: 3 },
    history: [
      move(9, "LEAD", "County records lead"),
      move(7, "EVALUATING", "Half-finished remodel, permits are open"),
      move(1, "OFFER_SENT", "Offered $265,000 as-is"),
    ],
  },
  {
    propertyId: "P024",
    agentId: "marco",
    seller: "Sheila Barrow",
    motivation: "Section 8 inspection failed",
    offerPrice: 82_000,
    exitPrice: 94_000,
    nextStep: { text: "Follow Up", inDays: 4 },
    history: [
      move(10, "LEAD", "Partner feed lead"),
      move(8, "EVALUATING", "Needs HVAC in one unit"),
      move(2, "OFFER_SENT", "Offered $82,000"),
      log(1, "TEXT", "Sheila has the offer and is reading it"),
    ],
  },
  {
    propertyId: "P003",
    agentId: "daniel",
    seller: "Nathan Boyle",
    motivation: "Listing expired twice",
    offerPrice: 245_000,
    exitPrice: 264_000,
    nextStep: { text: "Buyer Pitch", inDays: 3, owner: "Buyer" },
    history: [
      move(16, "LEAD", "Partner feed lead"),
      move(14, "EVALUATING", "Listing expired twice at $340,000"),
      move(7, "OFFER_SENT", "Offered $238,000"),
      move(3, "NEGOTIATING", "Countered at $255,000"),
      log(1, "CALL", "He is close to $245,000 with a flexible move-out"),
    ],
  },
  {
    propertyId: "P012",
    agentId: "daniel",
    seller: "Rosa Jimenez",
    motivation: "Moving closer to family",
    offerPrice: 228_000,
    exitPrice: 249_000,
    contract: { signedDaysAgo: 9, closesInDays: 12, done: ["emd", "inspection"] },
    nextStep: { text: "Chase Title", inDays: 4, owner: "Title" },
    history: [
      move(26, "LEAD", "County records lead"),
      move(24, "EVALUATING", "Solid brick, new water heater"),
      move(17, "OFFER_SENT", "Offered $220,000"),
      move(14, "NEGOTIATING", "Countered at $235,000"),
      move(9, "UNDER_CONTRACT", "Settled at $228,000"),
      log(7, "MILESTONE", "EMD done"),
      log(2, "MILESTONE", "Inspection done"),
    ],
  },
  {
    propertyId: "P022",
    agentId: "daniel",
    seller: "Walter Gibbs",
    motivation: "Needs funds for assisted living",
    offerPrice: 79_000,
    exitPrice: 91_500,
    contract: { signedDaysAgo: 19, closesInDays: 2, done: ["emd", "inspection", "title"] },
    nextStep: { text: "Follow Up", inDays: 0, owner: "TC" },
    history: [
      move(33, "LEAD", "Agent listing"),
      move(31, "EVALUATING", "Small house, light repairs"),
      move(25, "OFFER_SENT", "Offered $79,000"),
      move(19, "UNDER_CONTRACT", "Accepted without a counter"),
      log(17, "MILESTONE", "EMD done"),
      log(13, "MILESTONE", "Inspection done"),
      log(3, "MILESTONE", "Title clear done"),
      log(1, "CALL", "Walter confirmed the signing time"),
    ],
  },
  {
    propertyId: "P028",
    agentId: "daniel",
    seller: "Monique Darby",
    motivation: "Avoiding foreclosure",
    offerPrice: 84_000,
    exitPrice: 97_000,
    contract: { signedDaysAgo: 16, closesInDays: 5, done: ["emd", "inspection", "title"] },
    nextStep: { text: "Buyer Pitch", inDays: 3, owner: "Buyer" },
    history: [
      move(30, "LEAD", "Agent listing"),
      move(28, "EVALUATING", "Foreclosure sale date is set, moving fast"),
      move(24, "OFFER_SENT", "Offered $80,000"),
      move(21, "NEGOTIATING", "Countered at $88,000"),
      move(16, "UNDER_CONTRACT", "Settled at $84,000"),
      log(14, "MILESTONE", "EMD done"),
      log(9, "MILESTONE", "Inspection done"),
      log(1, "MILESTONE", "Title clear done"),
    ],
  },
];

const CLOSED: Scenario[] = [
  {
    propertyId: "P006",
    agentId: "daniel",
    seller: "Opal Jennings",
    motivation: "Settling her mother's estate",
    offerPrice: 108_000,
    exitPrice: 123_000,
    contract: { signedDaysAgo: 30, closesInDays: -6, done: ["emd", "inspection", "title"] },
    history: [
      move(48, "LEAD", "Legacy list callback"),
      move(46, "EVALUATING", "Estate is through probate"),
      move(38, "OFFER_SENT", "Offered $104,000"),
      move(35, "NEGOTIATING", "Countered at $112,000"),
      move(30, "UNDER_CONTRACT", "Settled at $108,000"),
      move(6, "CLOSED", "Funded and recorded"),
    ],
  },
  {
    propertyId: "P020",
    agentId: "daniel",
    seller: "Travis Cole",
    motivation: "Military transfer",
    offerPrice: 69_000,
    exitPrice: 80_000,
    contract: { signedDaysAgo: 34, closesInDays: -13, done: ["emd", "inspection", "title"] },
    history: [
      move(45, "LEAD", "Agent listing"),
      move(43, "EVALUATING", "Transfer orders in hand"),
      move(39, "OFFER_SENT", "Offered $69,000"),
      move(34, "UNDER_CONTRACT", "Accepted without a counter"),
      move(13, "CLOSED", "Funded and recorded"),
    ],
  },
  {
    propertyId: "P013",
    agentId: "marco",
    seller: "Edith Nakamura",
    motivation: "Tired of repairs",
    offerPrice: 84_000,
    exitPrice: 96_000,
    contract: { signedDaysAgo: 40, closesInDays: -16, done: ["emd", "inspection", "title"] },
    history: [
      move(57, "LEAD", "Legacy list callback"),
      move(54, "EVALUATING", "Roof leak in the back bedroom"),
      move(47, "OFFER_SENT", "Offered $80,000"),
      move(44, "NEGOTIATING", "Countered at $90,000"),
      move(40, "UNDER_CONTRACT", "Settled at $84,000"),
      move(16, "CLOSED", "Funded and recorded"),
    ],
  },
];

const DEAD: Scenario[] = [
  {
    propertyId: "P010",
    agentId: "daniel",
    seller: "Stan Whitlock",
    motivation: "Testing the market",
    offerPrice: 140_000,
    lostReason: "PRICE_TOO_FAR_APART",
    history: [
      move(28, "LEAD", "Legacy list callback"),
      move(26, "EVALUATING", "He believes it is worth list price as-is"),
      move(20, "OFFER_SENT", "Offered $140,000"),
      move(17, "NEGOTIATING", "Countered at $240,000"),
      move(12, "DEAD", "Stan won't go below $235,000"),
    ],
  },
  {
    propertyId: "P014",
    agentId: "daniel",
    seller: "Lucille Grant",
    motivation: "Vacant for a year",
    offerPrice: 69_000,
    exitPrice: 80_000,
    lostReason: "INSPECTION_REHAB_ISSUE",
    contract: { signedDaysAgo: 18, closesInDays: 8, done: ["emd"] },
    history: [
      move(35, "LEAD", "Agent listing"),
      move(33, "EVALUATING", "Some cracking in the hallway drywall"),
      move(26, "OFFER_SENT", "Offered $69,000"),
      move(18, "UNDER_CONTRACT", "Accepted without a counter"),
      log(16, "MILESTONE", "EMD done"),
      move(11, "DEAD", "Inspection: foundation crack, $28,000 to repair"),
    ],
  },
  {
    propertyId: "P016",
    agentId: "daniel",
    seller: "Jerome Pike",
    motivation: "Said he needed cash quickly",
    offerPrice: 86_000,
    lostReason: "SELLER_GHOSTED",
    history: [
      move(40, "LEAD", "Partner feed lead"),
      move(37, "EVALUATING", "Exterior only, he missed the walkthrough"),
      move(33, "OFFER_SENT", "Offered $86,000"),
      log(28, "CALL", "Third voicemail, no reply"),
      move(21, "DEAD", "No answer in 12 days. Number now disconnected"),
    ],
  },
  {
    propertyId: "P019",
    agentId: "marco",
    seller: "Priscilla Dunn",
    motivation: "Business loan coming due",
    offerPrice: 280_000,
    exitPrice: 303_000,
    lostReason: "TITLE_LIEN_ISSUE",
    contract: { signedDaysAgo: 27, closesInDays: 1, done: ["emd", "inspection"] },
    history: [
      move(44, "LEAD", "Partner feed lead"),
      move(41, "EVALUATING", "Large lot, major rehab"),
      move(35, "OFFER_SENT", "Offered $270,000"),
      move(31, "NEGOTIATING", "Countered at $290,000"),
      move(27, "UNDER_CONTRACT", "Settled at $280,000"),
      log(24, "MILESTONE", "EMD done"),
      log(20, "MILESTONE", "Inspection done"),
      move(9, "DEAD", "IRS lien larger than her proceeds"),
    ],
  },
];

export const SCENARIO_BUCKETS = {
  OVERDUE,
  STALE_OR_NO_NEXT_STEP,
  HEALTHY,
  CLOSED,
  DEAD,
};

export const SCENARIOS: Scenario[] = Object.values(SCENARIO_BUCKETS).flat();
