// Client side of real withdrawals. Money can only be sent from a server, so
// the call goes to a Cloud Function that is not written yet. Until then it
// fails with a clear message instead of pretending a payout happened.

const NOT_CONNECTED = "Il servizio di prelievo non è ancora collegato.";

// Next step: call a Cloud Function that validates the payment details, checks
// the balance, creates the payout and records the transaction server-side.
export const requestPayout = async (/* { amount, methodId, details } */) => {
  throw new Error(NOT_CONNECTED);
};
