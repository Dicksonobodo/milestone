import { useEffect, useState } from "react";
import { Check, KeyRound, RefreshCw, Search, ShieldCheck, Trash2 } from "lucide-react";
import {
  DEFAULT_MINIMUM_AMOUNT_MESSAGE,
  DEFAULT_SAFE_PIN_MESSAGE,
  DEFAULT_WITHDRAWAL_FEE_MESSAGE,
  getWithdrawalSettings,
  updateWithdrawalSettings,
} from "../../firebase/withdrawalSettings";
import {
  clearUserWithdrawalMessageType,
  clearWithdrawalSafePin,
  getAllUsers,
  setUserWithdrawalMessageType,
  setWithdrawalSafePin,
} from "../../firebase/firestore";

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
  const [userSearch, setUserSearch] = useState("");
  const [targetMessageType, setTargetMessageType] = useState("fee");
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState("");
  const [generatedPin, setGeneratedPin] = useState("");
  const [pinLoading, setPinLoading] = useState(false);

  useEffect(() => {
    getWithdrawalSettings()
      .then(setSettings)
      .catch(() => setStatus("Impossibile caricare le impostazioni."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    getAllUsers()
      .then((allUsers) => {
        if (active) setUsers(allUsers.filter((user) => user.role !== "admin"));
      })
      .catch(() => {
        if (active) setUsersError("Impossibile caricare gli utenti.");
      })
      .finally(() => {
        if (active) setUsersLoading(false);
      });
    return () => { active = false; };
  }, []);

  const refreshUsers = async () => {
    setUsersLoading(true);
    setUsersError("");
    try {
      const allUsers = await getAllUsers();
      setUsers(allUsers.filter((user) => user.role !== "admin"));
    } catch (loadError) {
      setUsersError(loadError.message || "Impossibile caricare gli utenti.");
    } finally {
      setUsersLoading(false);
    }
  };

  const handleSaveSettings = async (event) => {
    event.preventDefault();
    setSaving(true);
    setStatus("");
    try {
      await updateWithdrawalSettings(settings);
      if (!selectedUser?.withdrawalMessageType) {
        setTargetMessageType(settings.activeMessage);
      }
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

  const assignMessage = async () => {
    if (!selectedUid) return setStatus("Seleziona un utente prima di assegnare un messaggio.");
    setSaving(true);
    setStatus("");
    try {
      await setUserWithdrawalMessageType(selectedUid, targetMessageType);
      setUsers((previous) => previous.map((user) => user.uid === selectedUid
        ? { ...user, withdrawalMessageType: targetMessageType }
        : user));
      setStatus(`Messaggio assegnato a ${selectedUser?.fullName || selectedUser?.email || "l'utente"}.`);
    } catch (saveError) {
      setStatus(saveError.message || "Impossibile assegnare il messaggio.");
    } finally {
      setSaving(false);
    }
  };

  const resetUserMessage = async () => {
    if (!selectedUid) return setStatus("Seleziona un utente.");
    setSaving(true);
    setStatus("");
    try {
      await clearUserWithdrawalMessageType(selectedUid);
      setUsers((previous) => previous.map((user) => {
        if (user.uid !== selectedUid) return user;
        return { ...user, withdrawalMessageType: null };
      }));
      setTargetMessageType(settings.activeMessage);
      setStatus("L'utente ora utilizza il messaggio predefinito.");
    } catch (saveError) {
      setStatus(saveError.message || "Impossibile ripristinare il messaggio predefinito.");
    } finally {
      setSaving(false);
    }
  };

  const filteredUsers = users.filter((user) => {
    const search = userSearch.trim().toLocaleLowerCase();
    return !search || [user.fullName, user.email, user.uid]
      .some((value) => String(value || "").toLocaleLowerCase().includes(search));
  }).slice(0, 8);

  const selectedUser = users.find((user) => user.uid === selectedUid);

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

      <section className="admin-card">
        <div className="admin-card__header">
          <div>
            <p className="admin-card__eyebrow">Impostazione individuale</p>
            <h2>Mostra un messaggio a un utente specifico</h2>
          </div>
          <button
            type="button"
            className="admin-refresh-users"
            onClick={refreshUsers}
            disabled={usersLoading}
            aria-label="Aggiorna elenco utenti"
          >
            <RefreshCw size={16} />
          </button>
        </div>

        <label className="admin-user-search">
          <Search size={16} />
          <input
            type="search"
            value={userSearch}
            onChange={(event) => setUserSearch(event.target.value)}
            placeholder="Cerca per nome, email o ID..."
            aria-label="Cerca utenti per nome, email o ID"
          />
        </label>

        {usersLoading ? (
          <p className="admin-user-list-note">Caricamento utenti...</p>
        ) : usersError ? (
          <div className="admin-user-load-error">
            <p>{usersError}</p>
            <button type="button" onClick={refreshUsers}>Riprova</button>
          </div>
        ) : users.length === 0 ? (
          <p className="admin-user-list-note">Non sono stati trovati utenti.</p>
        ) : filteredUsers.length === 0 ? (
          <p className="admin-user-list-note">Nessun utente corrisponde alla ricerca.</p>
        ) : (
          <div className="admin-user-list" aria-label="Risultati utenti">
            {filteredUsers.map((user) => (
              <button
                type="button"
                key={user.uid}
                className={`admin-user-result${selectedUid === user.uid ? " is-selected" : ""}`}
                onClick={() => {
                  setSelectedUid(user.uid);
                  setTargetMessageType(user.withdrawalMessageType || settings.activeMessage);
                  setGeneratedPin("");
                  setStatus("");
                }}
              >
                <span className="admin-user-avatar">
                  {(user.fullName || user.email || "?").charAt(0).toUpperCase()}
                </span>
                <span className="admin-user-result__identity">
                  <strong>{user.fullName || "Utente"}</strong>
                  <small>{user.email || user.uid}</small>
                </span>
                <span className="admin-user-result__message">
                  {user.withdrawalMessageType
                    ? messageOptions.find((option) => option.id === user.withdrawalMessageType)?.title || "Personalizzato"
                    : "Predefinito"}
                </span>
              </button>
            ))}
          </div>
        )}

        {selectedUser && (
          <>
            <div className="admin-selected-user">
              <span className="admin-user-avatar">
                {(selectedUser.fullName || selectedUser.email || "?").charAt(0).toUpperCase()}
              </span>
              <div>
                <strong>{selectedUser.fullName || "Utente selezionato"}</strong>
                <small>{selectedUser.email || selectedUser.uid}</small>
              </div>
              <span>{selectedUser.withdrawalMessageType ? "Personalizzato" : "Predefinito"}</span>
            </div>
            <p className="admin-target-label">Messaggio da mostrare</p>
            <div className="admin-message-options">
              {messageOptions.map(({ id, title, icon: Icon, description }) => (
                <button
                  type="button"
                  key={id}
                  className={`admin-message-option${targetMessageType === id ? " is-active" : ""}`}
                  onClick={() => setTargetMessageType(id)}
                >
                  <span className="admin-message-option__icon"><Icon size={18} /></span>
                  <span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </span>
                  <span className="admin-message-option__check">{targetMessageType === id && <Check size={14} />}</span>
                </button>
              ))}
            </div>
            <div className="admin-pin-actions">
              <button
                type="button"
                className="admin-secondary-button"
                onClick={resetUserMessage}
                disabled={saving || !selectedUser.withdrawalMessageType}
              >
                Ripristina predefinito
              </button>
              <button
                type="button"
                className="admin-primary-button admin-primary-button--small"
                onClick={assignMessage}
                disabled={saving}
              >
                {saving ? "Salvataggio..." : "Assegna messaggio"}
              </button>
            </div>
          </>
        )}
      </section>

      <section className="admin-card admin-pin-card">
        <div className="admin-card__header">
          <div>
            <p className="admin-card__eyebrow">PIN utente</p>
            <h2>Genera un PIN sicuro</h2>
          </div>
          <KeyRound size={20} color="#4f46e5" />
        </div>

        {selectedUser ? (
          <>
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
        ) : <p className="admin-user-list-note">Seleziona un utente sopra per gestire il suo PIN.</p>}
      </section>
    </form>
  );
};

export default AdminWithdrawalSettings;
