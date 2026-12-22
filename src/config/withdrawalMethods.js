// Withdrawal methods shown on the Withdraw page.
//
// Payouts stay switched off until the server side is in place (a Cloud
// Function that creates the payout with the provider). While this is false the
// methods are shown, but users cannot submit withdrawal requests.
// Turn it on by setting VITE_PAYOUTS_ENABLED=true in .env / Vercel.
export const PAYOUTS_ENABLED = import.meta.env.VITE_PAYOUTS_ENABLED === "true";

// `eta` and `fee` must match the provider's real terms before going live.
// `fee: null` means "not set yet" and is shown as "Da definire", never as $0.
// Provider integrations and payout terms are not configured yet. Keep payout
// methods visible without implying that a payout is currently available.
export const WITHDRAWAL_METHODS = [
  {
    id: "bitcoin",
    label: "Bitcoin",
    eta: "Da definire",
    accountLabel: "Indirizzo Bitcoin",
    fee: null,
  },
  {
    id: "card",
    label: "Carta",
    eta: "Da definire",
    accountLabel: "Carta di pagamento",
    fee: null,
  },
  {
    id: "bank",
    label: "Bonifico bancario",
    eta: "Da definire",
    accountLabel: "Conto bancario",
    fee: null,
  },
  {
    id: "wire",
    label: "Bonifico internazionale",
    eta: "Da definire",
    accountLabel: "Conto per bonifico internazionale",
    fee: null,
  },
];

// Linked accounts are written to the user document by the server after the
// user finishes the provider's own onboarding, e.g.
//   payoutAccounts: { bank: { display: "IBAN ending 4821" } }
// Destination details entered on the Withdraw page stay in component state
// and are not written to Firestore.
