import { doc, deleteField, onSnapshot, updateDoc } from "firebase/firestore";
import { db } from "./config";

export const DEFAULT_WITHDRAWAL_FEE_MESSAGE =
  "Per prelevare con successo i fondi a tua disposizione, è necessario effettuare il pagamento della relativa commissione di elaborazione. Una volta che tale commissione sarà stata versata e confermata, la tua richiesta di prelievo potrà procedere, consentendo l'accredito dei fondi sul conto da te indicato, senza ulteriori ritardi.";
export const DEFAULT_MINIMUM_AMOUNT_MESSAGE =
  "L'importo minimo richiesto per effettuare un prelievo deve essere rispettato.";
export const DEFAULT_SAFE_PIN_MESSAGE =
  "Inserisci il PIN sicuro che hai ricevuto dal nostro team per confermare il prelievo.";

export const DEFAULT_WITHDRAWAL_SETTINGS = {
  activeMessage: "fee",
  feeMessage: DEFAULT_WITHDRAWAL_FEE_MESSAGE,
  feeAmount: 0,
  minimumAmount: 0,
  minimumAmountMessage: DEFAULT_MINIMUM_AMOUNT_MESSAGE,
  safePinMessage: DEFAULT_SAFE_PIN_MESSAGE,
};

export const normalizeWithdrawalSettings = (settings = {}) => ({
  ...DEFAULT_WITHDRAWAL_SETTINGS,
  ...settings,
  feeAmount: Number(settings.feeAmount) || 0,
  minimumAmount: Number(settings.minimumAmount) || 0,
});

export const subscribeUserWithdrawalSettings = (uid, onSettings, onError) =>
  onSnapshot(
    doc(db, "users", uid),
    (snapshot) => {
      const userData = snapshot.data() || {};
      onSettings(normalizeWithdrawalSettings(
        userData.withdrawalSettings || { activeMessage: userData.withdrawalMessageType }
      ));
    },
    onError
  );

export const updateUserWithdrawalSettings = async (uid, settings) => {
  const feeAmount = Number(settings.feeAmount);
  const minimumAmount = Number(settings.minimumAmount);
  if (!Number.isFinite(feeAmount) || feeAmount < 0) {
    throw new Error("La commissione deve essere un importo valido maggiore o uguale a zero.");
  }
  if (!Number.isFinite(minimumAmount) || minimumAmount < 0) {
    throw new Error("L'importo minimo deve essere un importo valido maggiore o uguale a zero.");
  }
  const normalized = {
    ...normalizeWithdrawalSettings(settings),
    feeAmount,
    minimumAmount,
  };
  if (!["fee", "minimum", "pin"].includes(normalized.activeMessage)) {
    throw new Error("Seleziona un messaggio valido.");
  }
  if (!normalized.feeMessage.trim() ||
      !normalized.minimumAmountMessage.trim() ||
      !normalized.safePinMessage.trim()) {
    throw new Error("Completa tutti i messaggi per questo utente.");
  }
  await updateDoc(doc(db, "users", uid), {
    withdrawalSettings: normalized,
  });
  return normalized;
};

export const clearUserWithdrawalSettings = async (uid) => {
  await updateDoc(doc(db, "users", uid), {
    withdrawalSettings: deleteField(),
  });
};
