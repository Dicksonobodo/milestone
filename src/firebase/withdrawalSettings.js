import { doc, getDoc, setDoc, onSnapshot } from "firebase/firestore";
import { db } from "./config";

export const DEFAULT_WITHDRAWAL_FEE_MESSAGE =
  "Per prelevare con successo i fondi a tua disposizione, è necessario effettuare il pagamento della relativa commissione di elaborazione. Una volta che tale commissione sarà stata versata e confermata, la tua richiesta di prelievo potrà procedere, consentendo l'accredito dei fondi sul conto da te indicato, senza ulteriori ritardi.";
export const DEFAULT_MINIMUM_AMOUNT_MESSAGE =
  "L'importo minimo richiesto per effettuare un prelievo deve essere rispettato.";
export const DEFAULT_SAFE_PIN_MESSAGE =
  "Inserisci il PIN sicuro che hai ricevuto dal nostro team per confermare il prelievo.";

const SETTINGS_REF = doc(db, "appSettings", "withdrawal");

export const getWithdrawalSettings = async () => {
  const snapshot = await getDoc(SETTINGS_REF);
  const data = snapshot.data() || {};
  return {
    activeMessage: data.activeMessage || "fee",
    feeMessage: data.feeMessage || DEFAULT_WITHDRAWAL_FEE_MESSAGE,
    minimumAmount: Number(data.minimumAmount) || 0,
    minimumAmountMessage: data.minimumAmountMessage || DEFAULT_MINIMUM_AMOUNT_MESSAGE,
    safePinMessage: data.safePinMessage || DEFAULT_SAFE_PIN_MESSAGE,
  };
};

export const subscribeWithdrawalSettings = (onSettings, onError) =>
  onSnapshot(
    SETTINGS_REF,
    (snapshot) => {
      const data = snapshot.data() || {};
      onSettings({
        activeMessage: data.activeMessage || "fee",
        feeMessage: data.feeMessage || DEFAULT_WITHDRAWAL_FEE_MESSAGE,
        minimumAmount: Number(data.minimumAmount) || 0,
        minimumAmountMessage: data.minimumAmountMessage || DEFAULT_MINIMUM_AMOUNT_MESSAGE,
        safePinMessage: data.safePinMessage || DEFAULT_SAFE_PIN_MESSAGE,
      });
    },
    onError
  );

export const updateWithdrawalSettings = async (settings) => {
  const feeMessage = settings.feeMessage?.trim();
  const minimumAmountMessage = settings.minimumAmountMessage?.trim();
  const safePinMessage = settings.safePinMessage?.trim();
  if (!feeMessage || !minimumAmountMessage || !safePinMessage) {
    throw new Error("Completa tutti i messaggi.");
  }
  if (!["fee", "minimum", "pin"].includes(settings.activeMessage)) {
    throw new Error("Seleziona un tipo di messaggio valido.");
  }
  if (Number(settings.minimumAmount) < 0) {
    throw new Error("L'importo minimo non può essere negativo.");
  }

  await setDoc(SETTINGS_REF, {
    activeMessage: settings.activeMessage,
    feeMessage,
    minimumAmount: Number(settings.minimumAmount) || 0,
    minimumAmountMessage,
    safePinMessage,
  }, { merge: true });
  return settings;
};
