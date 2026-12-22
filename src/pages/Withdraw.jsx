import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Bitcoin,
  Info,
  Building2,
  CheckCircle,
  CreditCard,
  Globe2,
  LockKeyhole,
  Wallet,
} from "lucide-react";
import BottomNav from "../components/ui/BottomNav";
import Modal from "../components/ui/Modal";
import { useAuth } from "../hooks/useAuth";
import LiveCardPreviewForm from "../components/withdrawal/LiveCardPreviewForm";
import BankSearch from "../components/withdrawal/BankSearch";
import {
  PAYOUTS_ENABLED,
  WITHDRAWAL_METHODS,
} from "../config/withdrawalMethods";
import { requestPayout } from "../firebase/payouts";
import {
  DEFAULT_WITHDRAWAL_SETTINGS,
  subscribeUserWithdrawalSettings,
} from "../firebase/withdrawalSettings";
import {
  validateWithdrawalSafePin,
} from "../firebase/firestore";

const QUICK_AMOUNTS = [25, 50, 75, 100];

const METHOD_ICONS = {
  bitcoin: Bitcoin,
  wire: Globe2,
  bank: Building2,
  card: CreditCard,
};

const EMPTY_DETAILS = {
  bitcoin: { address: "" },
  bank: {
    bankName: "",
    country: "",
    accountNumber: "",
    routingCode: "",
    selectedBank: null,
    manualEntry: false,
  },
  wire: { beneficiaryName: "", beneficiaryAddress: "", accountNumber: "", swift: "" },
};

const METHOD_FIELDS = {
  bitcoin: [
    { name: "address", label: "Indirizzo Bitcoin", placeholder: "Inserisci l'indirizzo BTC", maxLength: 100 },
  ],
  bank: [],
  wire: [
    { name: "beneficiaryName", label: "Nome beneficiario", placeholder: "Nome completo", maxLength: 100 },
    { name: "beneficiaryAddress", label: "Indirizzo beneficiario", placeholder: "Indirizzo completo", maxLength: 200 },
    { name: "accountNumber", label: "IBAN / Numero conto", placeholder: "Inserisci IBAN o numero conto", maxLength: 34 },
    { name: "swift", label: "SWIFT/BIC", placeholder: "Codice SWIFT/BIC", maxLength: 11 },
  ],
};

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatEuro = (value) =>
  `€ ${new Intl.NumberFormat("it-IT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)}`;

const Withdraw = () => {
  const navigate = useNavigate();
  const cardFormRef = useRef(null);
  const { currentUser, userData, refreshUserData } = useAuth();
  const [amount, setAmount] = useState("");
  const [methodId, setMethodId] = useState("bank");
  const [payoutDetails, setPayoutDetails] = useState(EMPTY_DETAILS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [success, setSuccess] = useState("");
  const [showBuildingModal, setShowBuildingModal] = useState(false);
  const [withdrawalSettings, setWithdrawalSettings] = useState(DEFAULT_WITHDRAWAL_SETTINGS);
  const [safePin, setSafePin] = useState("");
  const [safePinError, setSafePinError] = useState("");
  const [safePinVerified, setSafePinVerified] = useState(false);
  const [messageAcknowledged, setMessageAcknowledged] = useState(false);
  const [showInsufficientFundsModal, setShowInsufficientFundsModal] = useState(false);
  useEffect(() => {
    if (!currentUser?.uid) return undefined;
    return subscribeUserWithdrawalSettings(
      currentUser.uid,
      setWithdrawalSettings,
      () => setNotice("Non è stato possibile aggiornare le impostazioni del prelievo.")
    );
  }, [currentUser?.uid]);

  const balance = Math.max(0, Number(userData?.balance) || 0);
  const amountValue = Number(amount);
  const selectedMethod = WITHDRAWAL_METHODS.find(({ id }) => id === methodId);
  const selectedFields = METHOD_FIELDS[methodId] || [];
  const isTier2 = userData?.tier === 2;
  const activeWithdrawalMessage = withdrawalSettings.activeMessage;

  const updateAmount = (value) => {
    setAmount(value);
    setError("");
    setNotice("");
    setSuccess("");
  };

  const setQuickAmount = (percentage) => {
    const cents = Math.floor(balance * percentage);
    updateAmount((cents / 100).toFixed(2));
  };

  const updatePayoutDetail = (field, value) => {
    setPayoutDetails((previous) => ({
      ...previous,
      [methodId]: {
        ...previous[methodId],
        [field]: value,
        ...(methodId === "bank" && ["bankName", "country", "routingCode"].includes(field)
          ? { selectedBank: null }
          : {}),
      },
    }));
    setError("");
  };

  const updateBankDetails = (details) => {
    setPayoutDetails((previous) => ({ ...previous, bank: details }));
    setError("");
  };

  // Checks that the amount and every required field of the selected method are
  // filled in. Returns an error message, or "" when everything is complete.
  const validateWithdrawalDetails = () => {
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || !Number.isFinite(amountValue) || amountValue <= 0) {
      return "Inserisci un importo valido con massimo due decimali.";
    }
    if (methodId === "card") {
      return cardFormRef.current?.validate() || "";
    }
    if (methodId === "bank" && !payoutDetails.bank.selectedBank && !payoutDetails.bank.manualEntry) {
      return "Seleziona la tua banca dall'elenco o inserisci i dati manualmente.";
    }
    const requiredFields = methodId === "bank"
      ? [
        { name: "bankName", label: "Banca" },
        { name: "country", label: "Paese" },
        { name: "accountNumber", label: "Numero conto" },
      ]
      : selectedFields;
    const missingField = requiredFields.find(
      ({ name, required = true }) => required && !String(payoutDetails[methodId]?.[name] ?? "").trim()
    );
    if (missingField) {
      return `Compila il campo "${missingField.label}".`;
    }
    return "";
  };

  const handleWithdraw = async () => {
    setError("");
    setNotice("");
    // All details for the chosen method must be complete before any
    // admin-configured message (PIN, fee, minimum) is shown.
    const detailsError = validateWithdrawalDetails();
    if (detailsError) {
      setError(detailsError);
      return;
    }
    if (amountValue > balance) {
      setShowInsufficientFundsModal(true);
      return;
    }
    if (activeWithdrawalMessage === "pin" && !safePinVerified) {
      setSafePin("");
      setSafePinError("");
      setShowBuildingModal(true);
      return;
    }
    if (activeWithdrawalMessage !== "pin" &&
        (activeWithdrawalMessage === "fee" ||
         activeWithdrawalMessage === "minimum") &&
        !messageAcknowledged) {
      setShowBuildingModal(true);
      return;
    }
    if (!PAYOUTS_ENABLED) {
      setShowBuildingModal(true);
      return;
    }
    if (!isTier2) {
      setError("Per prelevare è necessario un account Tier 2. Contatta il supporto per richiedere l'aggiornamento.");
      return;
    }
    if (activeWithdrawalMessage === "minimum" &&
        withdrawalSettings.minimumAmount > 0 &&
        amountValue < withdrawalSettings.minimumAmount) {
      setError(`L'importo minimo per il prelievo è ${formatEuro(withdrawalSettings.minimumAmount)}.`);
      setShowBuildingModal(true);
      return;
    }
    if (methodId === "card") {
      setError("Il prelievo con carta non è ancora collegato a un provider sicuro. Il numero della carta non è stato inviato.");
      return;
    }
    setLoading(true);
    try {
      await requestPayout({
        amount: amountValue,
        methodId,
        details: payoutDetails[methodId],
      });
      setAmount("");
      setPayoutDetails((previous) => ({
        ...previous,
        [methodId]: { ...EMPTY_DETAILS[methodId] },
      }));
      setSuccess(`Richiesta di prelievo di ${formatCurrency(amountValue)} inviata.`);
      try {
        await refreshUserData();
      } catch (refreshError) {
        setNotice(`Richiesta inviata, ma il saldo visualizzato non si è aggiornato: ${refreshError.message}`);
      }
    } catch (withdrawError) {
      setError(withdrawError.message || "Non è stato possibile inviare la richiesta di prelievo.");
    } finally {
      setLoading(false);
    }
  };

  const handleWithdrawalModalAction = async () => {
    if (activeWithdrawalMessage === "pin") {
      if (safePinVerified) {
        setShowBuildingModal(false);
        navigate("/support");
        return;
      }
      setSafePinError("");
      if (!/^\d{6}$/.test(safePin)) {
        setSafePinError("Inserisci un PIN valido di 6 cifre.");
        return;
      }
      try {
        const valid = await validateWithdrawalSafePin(currentUser?.uid, safePin);
        if (!valid) {
          setSafePinError("PIN non valido per questo account. Verifica di usare l'account a cui è stato assegnato.");
          return;
        }
        setSafePinVerified(true);
        setSafePinError("");
      } catch {
        setSafePinError("Non è stato possibile verificare il PIN sul server. Controlla la connessione e riprova.");
      }
      return;
    }
    setShowBuildingModal(false);
    setMessageAcknowledged(true);
    navigate("/support");
  };

  const modalTitle = activeWithdrawalMessage === "minimum"
    ? `Importo minimo per il prelievo: ${formatEuro(withdrawalSettings.minimumAmount)}`
    : activeWithdrawalMessage === "pin"
      ? safePinVerified ? "PIN verificato" : "Verifica PIN sicuro"
      : withdrawalSettings.feeAmount > 0
        ? `Commissione di prelievo: ${formatEuro(withdrawalSettings.feeAmount)}`
        : "È prevista una commissione per l'elaborazione del prelievo";

  const modalMessage = activeWithdrawalMessage === "minimum"
    ? withdrawalSettings.minimumAmountMessage
    : activeWithdrawalMessage === "pin"
      ? withdrawalSettings.safePinMessage
      : withdrawalSettings.feeMessage;

  if (!selectedMethod) return null;

  return (
    <div className="narrow-page withdrawal-page">
      <header className="withdrawal-header">
        <button
          type="button"
          className="withdrawal-back"
          onClick={() => navigate("/dashboard")}
          aria-label="Torna alla dashboard"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <p className="withdrawal-kicker">CONTO MILESTONE</p>
          <h1>Preleva fondi</h1>
        </div>
        <span className="withdrawal-secure" aria-label="Connessione protetta">
          <LockKeyhole size={15} />
        </span>
      </header>

      <main className="withdrawal-content">
        <section className="withdrawal-balance">
          <div>
            <p className="withdrawal-label">Saldo disponibile</p>
            <strong>{formatCurrency(balance)}</strong>
          </div>
          <span className="withdrawal-balance__badge">
            {isTier2 ? <CheckCircle size={14} /> : <LockKeyhole size={14} />}
            Tier {isTier2 ? "2" : "1"}
          </span>
        </section>

        {success && (
          <div className="withdrawal-alert withdrawal-alert--success" role="status">
            <CheckCircle size={17} />
            <span>{success}</span>
          </div>
        )}
        {notice && <p className="withdrawal-notice" role="status">{notice}</p>}

        <section className="withdrawal-panel">
          <label className="withdrawal-label" htmlFor="withdrawal-amount">
            Importo prelievo (USD)
          </label>
          <div className="withdrawal-amount-field">
            <span>$</span>
            <input
              id="withdrawal-amount"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={amount}
              onChange={(event) => updateAmount(event.target.value)}
              aria-describedby="withdrawal-amount-help"
            />
          </div>
          <div className="withdrawal-percentages" id="withdrawal-amount-help">
            {QUICK_AMOUNTS.map((percentage) => (
              <button
                type="button"
                key={percentage}
                className={amount === (Math.floor(balance * percentage) / 100).toFixed(2) ? "is-active" : ""}
                onClick={() => setQuickAmount(percentage)}
              >
                {percentage === 100 ? "Max" : `${percentage}%`}
              </button>
            ))}
          </div>
        </section>

        <section className="withdrawal-methods">
          <div className="withdrawal-section-heading">
            <div>
              <p className="withdrawal-label">DESTINAZIONE</p>
              <h2>Metodo di prelievo</h2>
            </div>
            <span className="withdrawal-encrypted"><LockKeyhole size={13} /> Sicuro</span>
          </div>

          <div className="withdraw-methods__list">
            {WITHDRAWAL_METHODS.map((method) => {
              const Icon = METHOD_ICONS[method.id] || Wallet;
              const isSelected = methodId === method.id;
              return (
                <button
                  type="button"
                  key={method.id}
                  className={`withdraw-method${isSelected ? " is-selected" : ""}`}
                  onClick={() => {
                    setMethodId(method.id);
                    setError("");
                    setNotice("");
                  }}
                  aria-pressed={isSelected}
                >
                  <span className={`withdraw-method__icon withdraw-method__icon--${method.id}`}>
                    <Icon size={20} />
                  </span>
                  <span className="withdraw-method__body">
                    <strong>{method.label}</strong>
                    <span>{method.accountLabel}</span>
                  </span>
                  <span className="withdraw-method__radio" />
                </button>
              );
            })}
          </div>

          {methodId === "card" ? (
            <LiveCardPreviewForm ref={cardFormRef} />
          ) : methodId === "bank" ? (
            <>
              <BankSearch
                details={payoutDetails.bank}
                onBankSelect={updateBankDetails}
                onManualEntry={updateBankDetails}
                onChangeSelection={updateBankDetails}
                onSearchDirectory={updateBankDetails}
              />
              {payoutDetails.bank.manualEntry && (
                <div className="withdrawal-details">
                  {[
                    { name: "bankName", label: "Nome banca", placeholder: "Inserisci il nome della banca" },
                    { name: "country", label: "Paese", placeholder: "Inserisci il paese" },
                    { name: "routingCode", label: "SWIFT/BIC o codice di instradamento", placeholder: "Facoltativo", required: false },
                  ].map((field) => (
                    <label className="withdrawal-detail-field" key={field.name} htmlFor={`payout-bank-${field.name}`}>
                      <span>{field.label}{field.required === false ? " (facoltativo)" : ""}</span>
                      <input
                        id={`payout-bank-${field.name}`}
                        type="text"
                        autoComplete="off"
                        maxLength={field.name === "routingCode" ? 17 : 100}
                        placeholder={field.placeholder}
                        value={payoutDetails.bank[field.name]}
                        autoFocus={field.name === "bankName"}
                        onChange={(event) => updatePayoutDetail(field.name, event.target.value)}
                      />
                    </label>
                  ))}
                </div>
              )}
              <label className="withdrawal-detail-field" htmlFor="payout-bank-account">
                <span>Numero conto</span>
                <input
                  id="payout-bank-account"
                  type="text"
                  autoComplete="off"
                  maxLength={34}
                  placeholder="Inserisci IBAN o numero conto"
                  value={payoutDetails.bank.accountNumber}
                  onChange={(event) => updatePayoutDetail("accountNumber", event.target.value)}
                />
              </label>
            </>
          ) : (
            <div className="withdrawal-details">
              {selectedFields.map((field) => (
                <label className="withdrawal-detail-field" key={field.name} htmlFor={`payout-${methodId}-${field.name}`}>
                  <span>{field.label}{field.required === false ? " (facoltativo)" : ""}</span>
                  <input
                    id={`payout-${methodId}-${field.name}`}
                    type="text"
                    inputMode={field.inputMode}
                    autoComplete="off"
                    maxLength={field.maxLength}
                    placeholder={field.placeholder}
                    value={payoutDetails[methodId][field.name]}
                    onChange={(event) => updatePayoutDetail(field.name, event.target.value)}
                  />
                </label>
              ))}
            </div>
          )}
        </section>

        <section className="withdrawal-summary" aria-label="Riepilogo prelievo">
          <div>
            <span>Importo prelievo</span>
            <strong>{formatCurrency(amountValue)}</strong>
          </div>
          <div>
            <span>Commissione</span>
            <strong>
              {withdrawalSettings.feeAmount > 0
                ? formatEuro(withdrawalSettings.feeAmount)
                : selectedMethod.fee === null
                  ? "Da definire"
                  : formatCurrency(selectedMethod.fee)}
            </strong>
          </div>
          <div>
            <span>Tempo stimato</span>
            <strong>{PAYOUTS_ENABLED ? selectedMethod.eta : "Da confermare"}</strong>
          </div>
        </section>

        
        {!isTier2 && (
          <div className="withdrawal-tier-note">
            <LockKeyhole size={17} />
            <p>Per abilitare i prelievi, richiedi l&apos;aggiornamento a Tier 2 al supporto.</p>
            <button type="button" onClick={() => navigate("/support")}>Supporto</button>
          </div>
        )}

        {error && <p className="withdrawal-error" role="alert">{error}</p>}

        <button
          type="button"
          className="withdrawal-continue"
          onClick={handleWithdraw}
          disabled={loading}
        >
          {loading ? "Elaborazione…" : "Preleva fondi"}
          {!loading && <ArrowRight size={18} />}
        </button>
        <p className="withdrawal-footer-note">
          <LockKeyhole size={13} />
          I dettagli non vengono memorizzati da questa app.
        </p>
      </main>

      <Modal
        isOpen={showBuildingModal}
        onClose={() => setShowBuildingModal(false)}
        title={modalTitle}
        actionLabel={activeWithdrawalMessage === "pin" && !safePinVerified ? "Verifica PIN" : "Contatta il supporto"}
        onAction={handleWithdrawalModalAction}
      >
        <div className="flex flex-col items-center text-center gap-3">
          <span className="w-12 h-12 flex items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <Info size={22} />
          </span>
          <p className="text-sm text-gray-600 leading-relaxed">
           {modalMessage}
          </p>
          {activeWithdrawalMessage === "pin" && (
            safePinVerified ? (
              <div className="withdrawal-pin-success" role="status">
                <span className="withdrawal-pin-success__badge">
                  <CheckCircle size={34} />
                </span>
                <strong>PIN sicuro verificato</strong>
                <p>Contatta il supporto e comunica che il PIN è stato verificato per proseguire.</p>
              </div>
            ) : (
              <div className="w-full">
                <label className="block text-left text-xs font-bold text-gray-600 mb-2" htmlFor="withdrawal-safe-pin">
                  PIN sicuro
                </label>
                <input
                  id="withdrawal-safe-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={6}
                  value={safePin}
                  onChange={(event) => {
                    setSafePin(event.target.value.replace(/\D/g, "").slice(0, 6));
                    setSafePinError("");
                  }}
                  placeholder="Inserisci il tuo PIN"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-center text-lg tracking-[0.35em]"
                />
                <p className="mt-2 text-sm text-gray-600 leading-relaxed">
                  Non hai ricevuto il PIN? Contatta il supporto per richiederlo.
                </p>
                {safePinError && (
                  <p className="mt-2 text-sm font-semibold text-red-600" role="alert">{safePinError}</p>
                )}
              </div>
            )
          )}
          {activeWithdrawalMessage !== "pin" && (
            <p className="text-sm text-gray-600 leading-relaxed">
              Per prelevare i tuoi fondi o per qualsiasi domanda, contatta il nostro supporto.
            </p>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={showInsufficientFundsModal}
        onClose={() => setShowInsufficientFundsModal(false)}
        title="Fondi insufficienti"
        actionLabel="Modifica importo"
        onAction={() => {
          setShowInsufficientFundsModal(false);
          requestAnimationFrame(() => document.getElementById("withdrawal-amount")?.focus());
        }}
      >
        <div className="flex flex-col items-center text-center gap-3">
          <span className="w-12 h-12 flex items-center justify-center rounded-full bg-red-50 text-red-600">
            <Wallet size={22} />
          </span>
          <p className="text-sm text-gray-600 leading-relaxed">
            L&apos;importo richiesto supera il saldo disponibile sul tuo conto.
          </p>
          <div className="w-full rounded-xl bg-gray-50 px-4 py-3 text-sm">
            <div className="flex justify-between py-1">
              <span className="text-gray-500">Importo richiesto</span>
              <strong className="text-gray-900">{formatCurrency(amountValue)}</strong>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-gray-500">Saldo disponibile</span>
              <strong className="text-gray-900">{formatCurrency(balance)}</strong>
            </div>
          </div>
        </div>
      </Modal>

      <BottomNav />
    </div>
  );
};

export default Withdraw;