import { useCallback, useEffect, useState } from "react";
import { getAllUsers, fundUserAccount, upgradeToTier2, deleteUserDoc } from "../../firebase/firestore";
import { useAuth } from "../../hooks/useAuth";
import { Search, CheckCircle, ArrowUpCircle, Users, Trash2, AlertTriangle, RefreshCw } from "lucide-react";

const QUICK_AMOUNTS = [100, 500, 1000, 5000];

const FundUserForm = () => {
  const { currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [selectedUid, setSelectedUid] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [loadError, setLoadError] = useState("");

  const card = {
    background: "#fff", borderRadius: 20,
    border: "1px solid #e8eaf0", padding: "18px 16px",
    marginBottom: 12,
  };
  const label = {
    fontSize: 10, fontWeight: 600, color: "#9ca3af",
    letterSpacing: "1.4px", textTransform: "uppercase",
    display: "block", marginBottom: 8,
  };

  const fetchUsers = useCallback(async () => {
    setFetching(true);
    setLoadError("");
    try {
      const all = await getAllUsers();
      setUsers(all.filter((u) => u.role !== "admin"));
      setUsersLoaded(true);
    } catch (fetchError) {
      setLoadError(fetchError.message || "Impossibile caricare gli utenti.");
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getAllUsers()
      .then((all) => {
        if (!active) return;
        setUsers(all.filter((user) => user.role !== "admin"));
        setUsersLoaded(true);
      })
      .catch((fetchError) => {
        if (active) setLoadError(fetchError.message || "Impossibile caricare gli utenti.");
      })
      .finally(() => {
        if (active) setFetching(false);
      });
    return () => { active = false; };
  }, []);

  const handleFund = async () => {
    if (!selectedUid) return setError("Seleziona un utente.");
    if (!amount || isNaN(amount) || Number(amount) <= 0) return setError("Inserisci un importo valido.");
    setError("");
    setLoading(true);
    await fundUserAccount(selectedUid, Number(amount), currentUser.uid);
    const user = users.find((u) => u.uid === selectedUid);
    setSuccess(`$${Number(amount).toLocaleString()} finanziati a ${user?.fullName}!`);
    setAmount("");
    setSelectedUid("");
    setLoading(false);
    setTimeout(() => setSuccess(""), 4000);
  };

  const handleUpgradeTier = async () => {
    if (!selectedUid) return setError("Seleziona prima un utente.");
    setError("");
    setUpgrading(true);
    await upgradeToTier2(selectedUid);
    const user = users.find((u) => u.uid === selectedUid);
    setSuccess(`${user?.fullName} aggiornato a Tier 2!`);
    // update local state so badge reflects immediately
    setUsers((prev) => prev.map((u) => u.uid === selectedUid ? { ...u, tier: 2 } : u));
    setUpgrading(false);
    setTimeout(() => setSuccess(""), 4000);
  };

  const handleDeleteUser = async () => {
    setDeleting(true);
    const user = users.find((u) => u.uid === selectedUid);
    await deleteUserDoc(selectedUid);
    setUsers((prev) => prev.filter((u) => u.uid !== selectedUid));
    setSelectedUid("");
    setShowDeleteConfirm(false);
    setDeleting(false);
    setSuccess(`Account di ${user?.fullName} rimosso.`);
    setTimeout(() => setSuccess(""), 4000);
  };

  // ── empty state ────────────────────────────────────────────────────────────
  if (!usersLoaded) {
    return (
      <div style={{ ...card, textAlign: "center", padding: "40px 20px" }}>
        <div style={{
          width: 56, height: 56, borderRadius: 16, background: "#eef2ff",
          display: "flex", alignItems: "center", justifyContent: "center",
          margin: "0 auto 14px",
        }}>
          <Users size={24} color="#4f46e5" />
        </div>
        <p style={{ fontSize: 14, fontWeight: 700, color: "#111827", margin: "0 0 4px" }}>
          {fetching ? "Caricamento utenti" : "Non è stato possibile caricare gli utenti"}
        </p>
        <p style={{ fontSize: 12, color: "#9ca3af", margin: "0 0 20px", lineHeight: 1.6 }}>
          {loadError || "Recupera gli account per finanziarli, aggiornarli o gestirli."}
        </p>
        <button
          onClick={fetchUsers}
          disabled={fetching}
          style={{
            height: 44, paddingLeft: 20, paddingRight: 20, borderRadius: 12,
            background: fetching ? "#a5b4fc" : "linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)",
            border: "none", color: "#fff", fontSize: 14, fontWeight: 700,
            display: "inline-flex", alignItems: "center", gap: 7,
            cursor: fetching ? "not-allowed" : "pointer", fontFamily: "inherit",
          }}
        >
          <RefreshCw size={15} />
          {fetching ? "Caricamento..." : "Riprova"}
        </button>
      </div>
    );
  }

  const selectedUser = users.find((u) => u.uid === selectedUid);
  const normalizedSearch = userSearch.trim().toLocaleLowerCase();
  const filteredUsers = users.filter((user) => (
    !normalizedSearch ||
    [user.fullName, user.email, user.uid].some((value) =>
      String(value || "").toLocaleLowerCase().includes(normalizedSearch)
    )
  )).slice(0, 6);

  return (
    <div>

      {/* ── USER SELECT ── */}
      <div style={card}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 10 }}>
          <div>
            <span style={label}>Seleziona utente</span>
            <span style={{ fontSize: 11, color: "#9ca3af" }}>{users.length} account disponibili</span>
          </div>
          <button
            type="button"
            onClick={fetchUsers}
            disabled={fetching}
            aria-label="Aggiorna elenco utenti"
            style={{
              width: 36, height: 36, border: "1px solid #e5e7eb", borderRadius: 10,
              background: "#fff", color: "#4f46e5", display: "inline-flex",
              alignItems: "center", justifyContent: "center", cursor: fetching ? "default" : "pointer",
            }}
          >
            <RefreshCw size={15} />
          </button>
        </div>
        <label className="admin-user-search">
          <Search size={16} />
          <input
            type="search"
            value={userSearch}
            onChange={(event) => {
              setUserSearch(event.target.value);
              setSelectedUid("");
              setShowDeleteConfirm(false);
            }}
            placeholder="Cerca per nome, email o ID..."
            aria-label="Cerca utenti"
          />
        </label>

        {userSearch.trim() && (
          <div className="admin-user-list" aria-label="Risultati ricerca utenti">
            {filteredUsers.length ? filteredUsers.map((user) => (
              <button
                type="button"
                key={user.uid}
                className={`admin-user-result${selectedUid === user.uid ? " is-selected" : ""}`}
                onClick={() => {
                  setSelectedUid(user.uid);
                  setUserSearch(user.fullName || user.email || "");
                  setShowDeleteConfirm(false);
                  setError("");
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
                  ${Number(user.balance || 0).toLocaleString()} · Tier {user.tier || 1}
                </span>
              </button>
            )) : (
              <p className="admin-user-list-note">Nessun utente corrisponde alla ricerca.</p>
            )}
          </div>
        )}

        {/* selected user info pill */}
        {selectedUser && (
          <div style={{
            marginTop: 10, padding: "10px 14px",
            background: "#f9fafb", borderRadius: 12, border: "1px solid #e8eaf0",
            display: "flex", alignItems: "center", gap: 10,
          }}>
            <div style={{
              width: 34, height: 34, borderRadius: "50%", background: "#eef2ff",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 13, fontWeight: 700, color: "#4f46e5", flexShrink: 0,
            }}>
              {(selectedUser.fullName || selectedUser.email || "?").charAt(0).toUpperCase()}
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: 13, fontWeight: 600, color: "#111827", margin: 0 }}>{selectedUser.fullName || "Utente"}</p>
              <p style={{ fontSize: 11, color: "#9ca3af", margin: 0 }}>{selectedUser.email || selectedUser.uid}</p>
            </div>
            <div style={{
              fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 8,
              background: selectedUser.tier === 2 ? "#dcfce7" : "#fff7ed",
              color: selectedUser.tier === 2 ? "#16a34a" : "#d97706",
            }}>
              Tier {selectedUser.tier || 1}
            </div>
          </div>
        )}
        {!users.length && <p className="admin-user-list-note">Non sono ancora presenti account utente.</p>}
      </div>

      {/* ── AMOUNT ── */}
      <div style={card}>
        <span style={label}>Importo da finanziare</span>
        <div style={{ position: "relative", marginBottom: 12 }}>
          <span style={{
            position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)",
            fontSize: 20, fontWeight: 700, color: "#6366f1", pointerEvents: "none",
          }}>$</span>
          <input
            type="number"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            style={{
              width: "100%", boxSizing: "border-box",
              height: 56, borderRadius: 12,
              border: "1px solid #e5e7eb", background: "#f9fafb",
              paddingLeft: 36, paddingRight: 16,
              fontSize: 22, fontWeight: 700, color: "#111827",
              outline: "none", fontFamily: "inherit", letterSpacing: "-0.3px",
            }}
          />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
          {QUICK_AMOUNTS.map((q) => {
            const active = amount === String(q);
            return (
              <button key={q} onClick={() => setAmount(String(q))} style={{
                height: 34, borderRadius: 10,
                border: active ? "1.5px solid #6366f1" : "1px solid #e5e7eb",
                background: active ? "#eef2ff" : "#f9fafb",
                fontSize: 12, fontWeight: 600,
                color: active ? "#4f46e5" : "#6b7280",
                cursor: "pointer", fontFamily: "inherit",
              }}>
                ${q >= 1000 ? `${q / 1000}k` : q}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── ERROR / SUCCESS ── */}
      {error && (
        <p style={{ fontSize: 12, fontWeight: 600, color: "#ef4444", textAlign: "center", marginBottom: 12 }}>{error}</p>
      )}
      {success && (
        <div style={{
          display: "flex", alignItems: "center", gap: 8,
          background: "#f0fdf4", border: "1px solid #bbf7d0",
          borderRadius: 12, padding: "10px 14px", marginBottom: 12,
        }}>
          <CheckCircle size={15} color="#16a34a" style={{ flexShrink: 0 }} />
          <span style={{ fontSize: 12, fontWeight: 600, color: "#15803d" }}>{success}</span>
        </div>
      )}

      {/* ── FUND BUTTON ── */}
      <button
        onClick={handleFund}
        disabled={loading}
        style={{
          width: "100%", height: 52, borderRadius: 16, marginBottom: 10,
          background: loading ? "#a5b4fc" : "linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)",
          border: "none", color: "#fff", fontSize: 15, fontWeight: 700,
          cursor: loading ? "not-allowed" : "pointer",
          fontFamily: "inherit", letterSpacing: "-0.2px",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
        }}
      >
        {loading ? "Elaborazione..." : "Finanzia account"}
      </button>

      {/* ── UPGRADE TIER BUTTON ── */}
      <button
        onClick={handleUpgradeTier}
        disabled={upgrading || selectedUser?.tier === 2}
        style={{
          width: "100%", height: 48, borderRadius: 16, marginBottom: 10,
          background: selectedUser?.tier === 2 ? "#f0fdf4" : "#f9fafb",
          border: `1px solid ${selectedUser?.tier === 2 ? "#bbf7d0" : "#e5e7eb"}`,
          color: selectedUser?.tier === 2 ? "#16a34a" : "#374151",
          fontSize: 14, fontWeight: 600,
          cursor: selectedUser?.tier === 2 || upgrading ? "not-allowed" : "pointer",
          fontFamily: "inherit",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
          opacity: upgrading ? 0.6 : 1,
        }}
      >
        <ArrowUpCircle size={16} color={selectedUser?.tier === 2 ? "#16a34a" : "#6b7280"} />
        {selectedUser?.tier === 2 ? "Già Tier 2" : upgrading ? "Aggiornamento..." : "Aggiorna a Tier 2"}
      </button>

      {/* ── DELETE USER ── */}
      {!showDeleteConfirm ? (
        <button
          onClick={() => { if (!selectedUid) return setError("Seleziona prima un utente."); setShowDeleteConfirm(true); }}
          style={{
            width: "100%", height: 48, borderRadius: 16,
            background: "#fff1f2", border: "1px solid #fecdd3",
            color: "#e11d48", fontSize: 14, fontWeight: 600,
            cursor: "pointer", fontFamily: "inherit",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
          }}
        >
          <Trash2 size={16} />
          Elimina account utente
        </button>
      ) : (
        /* ── DELETE CONFIRM INLINE ── */
        <div style={{
          background: "#fff1f2", border: "1px solid #fecdd3",
          borderRadius: 16, padding: "16px",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10, flexShrink: 0,
              background: "#ffe4e6",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <AlertTriangle size={18} color="#e11d48" />
            </div>
            <div>
              <p style={{ fontSize: 13, fontWeight: 700, color: "#e11d48", margin: 0 }}>Eliminare questo account?</p>
              <p style={{ fontSize: 11, color: "#f43f5e", margin: 0 }}>
                Questo rimuove i dati di Firestore di <strong>{selectedUser?.fullName}</strong> definitivamente.
              </p>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => setShowDeleteConfirm(false)}
              style={{
                flex: 1, height: 42, borderRadius: 12,
                border: "1px solid #fecdd3", background: "#fff",
                fontSize: 13, fontWeight: 600, color: "#6b7280",
                cursor: "pointer", fontFamily: "inherit",
              }}
            >
              Annulla
            </button>
            <button
              onClick={handleDeleteUser}
              disabled={deleting}
              style={{
                flex: 2, height: 42, borderRadius: 12,
                background: deleting ? "#fda4af" : "linear-gradient(135deg, #e11d48 0%, #f43f5e 100%)",
                border: "none", fontSize: 13, fontWeight: 700, color: "#fff",
                cursor: deleting ? "not-allowed" : "pointer", fontFamily: "inherit",
              }}
            >
              {deleting ? "Eliminazione..." : "Sì, elimina"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default FundUserForm;