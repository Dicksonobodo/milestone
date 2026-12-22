import { useNavigate } from "react-router-dom";
import { useState } from "react";
import FundUserForm from "../components/admin/FundUserForm";
import AdminSupport from "../components/admin/AdminSupport";
import AdminWithdrawalSettings from "../components/admin/AdminWithdrawalSettings";
import { ArrowLeft, Users, MessageCircle, Shield, Wallet } from "lucide-react";

const AdminPanel = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState("fund");

  return (
    <div className="admin-page">
      <header className="admin-hero">
        <div className="admin-hero__top">
          <button type="button" className="admin-back" onClick={() => navigate("/dashboard")} aria-label="Torna alla dashboard">
            <ArrowLeft size={18} />
          </button>
          <div className="admin-brand">
            <span className="admin-brand__icon"><Shield size={18} /></span>
            <div>
              <h1>Pannello admin</h1>
              <p>Milestone Bank</p>
            </div>
          </div>
          <span className="admin-live">Operativo</span>
        </div>

        <nav className="admin-tabs" aria-label="Sezioni amministrazione">
          {[
            { id: "fund", icon: Users, label: "Utenti" },
            { id: "withdrawal", icon: Wallet, label: "Prelievo" },
            { id: "support", icon: MessageCircle, label: "Supporto" },
          ].map(({ id, icon: Icon, label }) => (
            <button
              type="button"
              key={id}
              className={tab === id ? "is-active" : ""}
              onClick={() => setTab(id)}
              aria-current={tab === id ? "page" : undefined}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="admin-content">
        {tab === "fund" && <FundUserForm />}
        {tab === "withdrawal" && <AdminWithdrawalSettings />}
        {tab === "support" && <AdminSupport />}
      </main>
    </div>
  );
};

export default AdminPanel;
