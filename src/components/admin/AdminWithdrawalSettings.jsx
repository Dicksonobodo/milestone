import { useEffect, useState } from "react";
import { Check, KeyRound, RefreshCw, Search, ShieldCheck, Trash2 } from "lucide-react";
import {
  DEFAULT_WITHDRAWAL_SETTINGS,
  normalizeWithdrawalSettings,
  updateUserWithdrawalSettings,
} from "../../firebase/withdrawalSettings";
import {
  clearWithdrawalSafePin,
  getAllUsers,
  setWithdrawalSafePin,
} from "../../firebase/firestore";

const MESSAGE_OPTIONS = [
  { id: "fee", title: "Messaggio commissione", icon: ShieldCheck, description: "Mostra la comunicazione sulla commissione." },
  { id: "minimum", title: "Importo minimo", icon: RefreshCw, description: "Mostra il requisito di importo minimo." },
  { id: "pin", title: "PIN sicuro", icon: KeyRound, description: "Richiede il PIN assegnato a questo utente." },
];

const AdminWithdrawalSettings = () => {
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [selectedUid, setSelectedUid] = useState("");
  const [settings, setSettings] = useState(DEFAULT_WITHDRAWAL_SETTINGS);
  const [generatedPin, setGeneratedPin] = useState("");
  const [saving, setSaving] = useState(false);
  const [pinLoading, setPinLoading] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    let active = true;
    getAllUsers()
      .then((allUsers) => {
        if (active) setUsers(allUsers.filter((user) => user.role !== "admin"));
      })
      .catch((error) => {
        if (active) setUsersError(error.message || "Impossibile caricare gli utenti.");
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
    } catch (error) {
      setUsersError(error.message || "Impossibile caricare gli utenti.");
    } finally {
      setUsersLoading(false);
    }
  };

  const selectedUser = users.find((user) => user.uid === selectedUid);
  const normalizedSearch = userSearch.trim().toLocaleLowerCase();
  const filteredUsers = users.filter((user) =>
    !normalizedSearch ||
    [user.fullName, user.email, user.uid].some((value) =>
      String(value || "").toLocaleLowerCase().includes(normalizedSearch)
    )
  ).slice(0, 8);

  const selectUser = (user) => {
    setSelectedUid(user.uid);
    setSettings(normalizeWithdrawalSettings(
      user.withdrawalSettings || { activeMessage: user.withdrawalMessageType }
    ));
    setGeneratedPin(user.withdrawalPinActive ? user.withdrawalPin || "" : "");
    setStatus("");
  };

  const updateSetting = (key, value) => {
    setSettings((previous) => ({ ...previous, [key]: value }));
  };

  const saveSettings = async () => {
    if (!selectedUid) return;
    setSaving(true);
    setStatus("");
    try {
      const savedSettings = await updateUserWithdrawalSettings(selectedUid, settings);
      setSettings(savedSettings);
      setUsers((previous) => previous.map((user) => user.uid === selectedUid
        ? { ...user, withdrawalSettings: savedSettings }
        : user));
      setStatus(`Impostazioni prelievo salvate per ${selectedUser?.fullName || selectedUser?.email || "l'utente"}.`);
    } catch (error) {
      setStatus(error.message || "Impossibile salvare le impostazioni.");
    } finally {
      setSaving(false);
    }
  };

  const resetSettings = () => {
    setSettings(DEFAULT_WITHDRAWAL_SETTINGS);
  };

  const generatePin = () => {
    const randomValue = new Uint32Array(1);
    window.crypto.getRandomValues(randomValue);
    setGeneratedPin(String(100000 + (randomValue[0] % 900000)));
  };

  const assignPin = async () => {
    if (!selectedUid) return;
    const pin = generatedPin || (() => {
      const randomValue = new Uint32Array(1);
      window.crypto.getRandomValues(randomValue);
      return String(100000 + (randomValue[0] % 900000));
    })();
    setPinLoading(true);
    setStatus("");
    try {
      await setWithdrawalSafePin(selectedUid, pin);
      setGeneratedPin(pin);
      setUsers((previous) => previous.map((user) => user.uid === selectedUid
        ? { ...user, withdrawalPin: pin, withdrawalPinActive: true }
        : user));
      setStatus(`PIN sicuro generato per ${selectedUser?.fullName || selectedUser?.email || "l'utente"}.`);
    } catch (error) {
      setStatus(error.message || "Impossibile assegnare il PIN.");
    } finally {
      setPinLoading(false);
    }
  };

  const revokePin = async () => {
    if (!selectedUid) return;
    setPinLoading(true);
    setStatus("");
    try {
      await clearWithdrawalSafePin(selectedUid);
      setGeneratedPin("");
      setUsers((previous) => previous.map((user) => user.uid === selectedUid
        ? { ...user, withdrawalPin: null, withdrawalPinActive: false }
        : user));
      setStatus("PIN sicuro revocato per l'utente selezionato.");
    } catch (error) {
      setStatus(error.message || "Impossibile revocare il PIN.");
    } finally {
      setPinLoading(false);
    }
  };

  return (
    <div className="admin-settings">
      <section className="admin-card">
        <div className="admin-card__header">
          <div>
            <p className="admin-card__eyebrow">Seleziona destinatario</p>
            <h2>Trova l'utente da configurare</h2>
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
        ) : filteredUsers.length === 0 ? (
          <p className="admin-user-list-note">
            {users.length ? "Nessun utente corrisponde alla ricerca." : "Non sono presenti account utente."}
          </p>
        ) : (
          <>
            <p className="admin-user-list-note">{users.length} account disponibili · massimo 8 risultati mostrati</p>
            <div className="admin-user-list" aria-label="Risultati utenti">
              {filteredUsers.map((user) => (
                <button
                  type="button"
                  key={user.uid}
                  className={`admin-user-result${selectedUid === user.uid ? " is-selected" : ""}`}
                  onClick={() => selectUser(user)}
                >
                  <span className="admin-user-avatar">
                    {(user.fullName || user.email || "?").charAt(0).toUpperCase()}
                  </span>
                  <span className="admin-user-result__identity">
                    <strong>{user.fullName || "Utente"}</strong>
                    <small>{user.email || user.uid}</small>
                  </span>
                  <span className="admin-user-result__message">
                    {user.withdrawalSettings || user.withdrawalMessageType
                      ? MESSAGE_OPTIONS.find(({ id }) =>
                        id === (user.withdrawalSettings?.activeMessage || user.withdrawalMessageType)
                      )?.title || "Configurato"
                      : "Non configurato"}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      {selectedUser && (
        <>
          <section className="admin-card">
            <div className="admin-card__header">
              <div>
                <p className="admin-card__eyebrow">Configurazione personale</p>
                <h2>{selectedUser.fullName || selectedUser.email}</h2>
              </div>
              <span className="admin-status-dot">Solo questo utente</span>
            </div>
            <p className="admin-user-list-note">
              Il messaggio, l'importo minimo e il PIN impostati qui non modificano le impostazioni degli altri utenti.
            </p>

            <p className="admin-target-label">Messaggio da mostrare al prelievo</p>
            <div className="admin-message-options">
              {MESSAGE_OPTIONS.map(({ id, title, icon: Icon, description }) => (
                <button
                  type="button"
                  key={id}
                  className={`admin-message-option${settings.activeMessage === id ? " is-active" : ""}`}
                  onClick={() => updateSetting("activeMessage", id)}
                >
                  <span className="admin-message-option__icon"><Icon size={18} /></span>
                  <span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </span>
                  <span className="admin-message-option__check">
                    {settings.activeMessage === id && <Check size={14} />}
                  </span>
                </button>
              ))}
            </div>

            <div className="admin-field-row">
              <label className="admin-field">
                <span>Messaggio commissione per questo utente</span>
                <textarea
                  rows={4}
                  value={settings.feeMessage}
                  onChange={(event) => updateSetting("feeMessage", event.target.value)}
                />
              </label>
              <label className="admin-field admin-field--amount">
                <span>Commissione (EUR)</span>
                <div className="admin-currency-input">
                  <b>€</b>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={settings.feeAmount}
                    onChange={(event) => updateSetting("feeAmount", event.target.value)}
                  />
                </div>
              </label>
            </div>

            <div className="admin-field-row">
              <label className="admin-field">
                <span>Messaggio importo minimo per questo utente</span>
                <textarea
                  rows={4}
                  value={settings.minimumAmountMessage}
                  onChange={(event) => updateSetting("minimumAmountMessage", event.target.value)}
                />
              </label>
              <label className="admin-field admin-field--amount">
                <span>Importo minimo (EUR)</span>
                <div className="admin-currency-input">
                  <b>€</b>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={settings.minimumAmount}
                    onChange={(event) => updateSetting("minimumAmount", event.target.value)}
                  />
                </div>
              </label>
            </div>

            <label className="admin-field">
              <span>Messaggio PIN sicuro per questo utente</span>
              <textarea
                rows={4}
                value={settings.safePinMessage}
                onChange={(event) => updateSetting("safePinMessage", event.target.value)}
              />
            </label>

            <div className="admin-pin-actions">
              <button type="button" className="admin-secondary-button" onClick={resetSettings} disabled={saving}>
                Ripristina valori iniziali
              </button>
              <button type="button" className="admin-primary-button admin-primary-button--small" onClick={saveSettings} disabled={saving}>
                {saving ? "Salvataggio..." : "Salva per questo utente"}
              </button>
            </div>
          </section>

          <section className="admin-card admin-pin-card">
            <div className="admin-card__header">
              <div>
                <p className="admin-card__eyebrow">PIN personale</p>
                <h2>PIN di {selectedUser.fullName || "questo utente"}</h2>
              </div>
              <KeyRound size={20} color="#4f46e5" />
            </div>
            <p className="admin-user-list-note">
              Il PIN generato è associato solo all'utente selezionato. Comunicalo direttamente a questo utente.
            </p>
            <div className="admin-pin-result">
              <div>
                <span>
                  {selectedUser.withdrawalPinActive && generatedPin === selectedUser.withdrawalPin
                    ? "PIN attualmente assegnato"
                    : "Nuovo PIN da assegnare"}
                </span>
                <strong>{generatedPin || "------"}</strong>
              </div>
              <button type="button" onClick={generatePin} aria-label="Genera nuovo PIN" disabled={pinLoading}>
                <RefreshCw size={16} />
              </button>
            </div>
            <div className="admin-pin-actions">
              <button type="button" className="admin-secondary-button" onClick={revokePin} disabled={!selectedUser.withdrawalPinActive || pinLoading}>
                <Trash2 size={15} /> Revoca PIN
              </button>
              <button type="button" className="admin-primary-button admin-primary-button--small" onClick={assignPin} disabled={!generatedPin || pinLoading}>
                <KeyRound size={15} /> Assegna a questo utente
              </button>
            </div>
          </section>
        </>
      )}

      {status && <div className="admin-status" role="status">{status}</div>}
    </div>
  );
};

export default AdminWithdrawalSettings;
