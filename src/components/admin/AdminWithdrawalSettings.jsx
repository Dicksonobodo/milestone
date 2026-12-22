import { useEffect, useState } from "react";
import { Check, KeyRound, RefreshCw, ShieldCheck, Trash2, Users } from "lucide-react";
import {
  DEFAULT_MINIMUM_AMOUNT_MESSAGE,
  DEFAULT_SAFE_PIN_MESSAGE,
  DEFAULT_WITHDRAWAL_FEE_MESSAGE,
  getWithdrawalSettings,
  updateWithdrawalSettings,
} from "../../firebase/withdrawalSettings";
import { clearWithdrawalSafePin, getAllUsers, setWithdrawalSafePin } from "../../firebase/firestore";

const AdminWithdrawalSettings = () => {
  const [settings, setSettings] = useState({
    activeMessage: "fee",
    feeMessage: DEFAULT_WITHDRAWAL_FEE_MESSAGE,
    minimumAmount: 0,
    minimumAmountMessage: DEFAULT_MINIMUM_AMOUNT_MESSAGE,
    safePinMessage: DEFAULT_SAFE_PIN_MESSAGE,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [users, setUsers] = useState([]);
  const [selectedUid, setSelectedUid] = useState("");
  const [generatedPin, setGeneratedPin] = useState("");
  const [pinLoading, setPinLoading] = useState(false);

  useEffect(() => {
    getWithdrawalSettings()
      .then(setSettings)
      .catch(() => setStatus("Impossibile caricare le impostazioni."))
      .finally(() => setLoading(false));
  }, []);

  const loadUsers = async () => {
    setPinLoading(true);
    try {
      const allUsers = await getAllUsers();
      setUsers(allUsers.filter((user) => user.role !== "admin"));
    } catch {
      setStatus("Impossibile caricare gli utenti.");
    } finally {
      setPinLoading(false);
    }
  };

  const handleSaveSettings = async (event) => {
    event.preventDefault();
    setSaving(true);
    setStatus("");
    try {
      await updateWithdrawalSettings(settings);
      setStatus("Impostazioni prelievo aggiornate.");
    } catch (saveError) {
      setStatus(saveError.message || "Impossibile aggiornare le impostazioni.");
    } finally {
      setSaving(false);
    }
  };

  const generatePin = () => {
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedPin(pin);
  };

  const assignPin = async () => {
    if (!selectedUid) return setStatus("Seleziona un utente prima di assegnare il PIN.");
    if (!generatedPin) generatePin();
    const pin = generatedPin || String(Math.floor(100000 + Math.random() * 900000));
    setPinLoading(true);
    setStatus("");
    try {
      await setWithdrawalSafePin(selectedUid, pin);
      setGeneratedPin(pin);
      setStatus(`PIN sicuro assegnato a ${users.find((user) => user.uid === selectedUid)?.fullName || "l'utente"}.`);
    } catch (pinError) {
      setStatus(pinError.message || "Impossibile assegnare il PIN.");
    } finally {
      setPinLoading(false);
    }
  };

  const revokePin = async () => {
    if (!selectedUid) return setStatus("Seleziona un utente.");
    setPinLoading(true);
    try {
      await clearWithdrawalSafePin(selectedUid);
      setGeneratedPin("");
      setStatus("PIN sicuro revocato.");
    } catch (pinError) {
      setStatus(pinError.message || "Impossibile revocare il PIN.");
    } finally {
      setPinLoading(false);
    }
  };

  const messageOptions = [
    { id: "fee", title: "Messaggio commissione", icon: ShieldCheck, description: "Mostra la richiesta della commissione." },
    { id: "minimum", title: "Importo minimo", icon: RefreshCw, description: "Mostra l'importo minimo richiesto." },
    { id: "pin", title: "PIN sicuro", icon: KeyRound, description: "Genera un PIN da fornire all'utente." },
  ];

  return (
    <form className="admin-settings" onSubmit={handleSaveSettings}>
      <section className="admin-card">
        <div className="admin-card__header">
          <div>
            <p className="admin-card__eyebrow">Visualizzazione utente</p>
            <h2>Scegli cosa mostrare al prelievo</h2>
          </div>
          <span className="admin-status-dot">Attivo</span>
        </div>

        <div className="admin-message-options">
          {messageOptions.map(({ id, title, icon: Icon, description }) => (
            <button
              type="button"
              key={id}
              className={`admin-message-option${settings.activeMessage === id ? " is-active" : ""}`}
              onClick={() => setSettings((previous) => ({ ...previous, activeMessage: id }))}
            >
              <span className="admin-message-option__icon"><Icon size={18} /></span>
              <span>
                <strong>{title}</strong>
                <small>{description}</small>
              </span>
              <span className="admin-message-option__check">{settings.activeMessage === id && <Check size={14} />}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="admin-card">
        <div className="admin-card__header">
          <div>
            <p className="admin-card__eyebrow">Messaggi configurabili</p>
            <h2>Contenuto modal</h2>
          </div>
        </div>

        <label className="admin-field">
          <span>Messaggio commissione</span>
          <textarea
            rows={4}
            disabled={loading || saving}
            value={settings.feeMessage}
            onChange={(event) => setSettings((previous) => ({ ...previous, feeMessage: event.target.value }))}
          />
        </label>

        <div className="admin-field-row">
          <label className="admin-field">
            <span>Messaggio importo minimo</span>
            <textarea
              rows={4}
              disabled={loading || saving}
              value={settings.minimumAmountMessage}
              onChange={(event) => setSettings((previous) => ({ ...previous, minimumAmountMessage: event.target.value }))}
            />
          </label>
          <label className="admin-field admin-field--amount">
            <span>Importo minimo (USD)</span>
            <div className="admin-currency-input">
              <b>$</b>
              <input
                type="number"
                min="0"
                step="0.01"
                value={settings.minimumAmount}
                onChange={(event) => setSettings((previous) => ({ ...previous, minimumAmount: event.target.value }))}
              />
            </div>
          </label>
        </div>

        <label className="admin-field">
          <span>Messaggio PIN sicuro</span>
          <textarea
            rows={4}
            disabled={loading || saving}
            value={settings.safePinMessage}
            onChange={(event) => setSettings((previous) => ({ ...previous, safePinMessage: event.target.value }))}
            placeholder="Inserisci il testo mostrato prima del campo PIN..."
          />
        </label>
      </section>

      {status && <div className="admin-status" role="status">{status}</div>}

      <button className="admin-primary-button" type="submit" disabled={loading || saving}>
        {saving ? "Salvataggio..." : "Salva configurazione"}
      </button>

      <section className="admin-card admin-pin-card">
        <div className="admin-card__header">
          <div>
            <p className="admin-card__eyebrow">PIN utente</p>
            <h2>Genera un PIN sicuro</h2>
          </div>
          <KeyRound size={20} color="#4f46e5" />
        </div>

        {users.length === 0 ? (
          <button type="button" className="admin-load-users" onClick={loadUsers} disabled={pinLoading}>
            <Users size={16} />
            {pinLoading ? "Caricamento..." : "Carica utenti"}
          </button>
        ) : (
          <>
            <label className="admin-field">
              <span>Seleziona utente</span>
              <select value={selectedUid} onChange={(event) => { setSelectedUid(event.target.value); setGeneratedPin(""); }}>
                <option value="">Scegli un utente...</option>
                {users.map((user) => (
                  <option key={user.uid} value={user.uid}>
                    {user.fullName || user.email} — {user.email}
                  </option>
                ))}
              </select>
            </label>
            <div className="admin-pin-result">
              <div>
                <span>PIN generato</span>
                <strong>{generatedPin || "------"}</strong>
              </div>
              <button type="button" onClick={generatePin} aria-label="Genera nuovo PIN">
                <RefreshCw size={16} />
              </button>
            </div>
            <div className="admin-pin-actions">
              <button type="button" className="admin-secondary-button" onClick={revokePin} disabled={!selectedUid || pinLoading}>
                <Trash2 size={15} /> Revoca
              </button>
              <button type="button" className="admin-primary-button admin-primary-button--small" onClick={assignPin} disabled={!selectedUid || pinLoading}>
                <KeyRound size={15} /> Assegna PIN
              </button>
            </div>
          </>
        )}
      </section>
    </form>
  );
};

export default AdminWithdrawalSettings;
