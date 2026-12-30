// An admin places an order for a client: first pick the client, then the same order form the client
// uses, running as that client (services they can order, their coupons, credit and month-end terms).
// The order lands on the client's account and records the admin who placed it. Drafts and online
// payment are left out: a draft would appear in the client's list, and only the client can pay online.
import { useLayoutEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import NewOrder from "../NewOrder";
import adminUserService from "../../services/adminUserService";
import { setOrderFor } from "../../services/orderFor";
import useAsyncResource from "../../hooks/useAsyncResource";
import { BackLink, EmptyState, PageHeader, SkeletonRows } from "../../components/dash";
import "./admin-new-order.css";

const loadClients = async () => {
  const response = await adminUserService.getUsers();
  return (response?.users || []).filter((user) => user.role === "client" && user.isActive)
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
};

const initial = (name) => String(name || "?").trim().charAt(0).toUpperCase();

function ClientPicker({ onPick }) {
  const { data, loading, error, reload } = useAsyncResource(loadClients, { errorMessage: "Couldn't load the clients." });
  const [query, setQuery] = useState("");
  const clients = useMemo(() => {
    const words = query.trim().toLowerCase();
    const list = data || [];
    return words ? list.filter((client) => [client.name, client.email, client.username].some((value) => String(value || "").toLowerCase().includes(words))) : list;
  }, [data, query]);

  return <div className="admin-new-order">
    <BackLink to="/admin/orders">Orders</BackLink>
    <PageHeader record title="New order" description="Pick the client this order is for. It goes on their account, with their prices and payment terms." />
    <div className="admin-new-order__search">
      <Search size={16} aria-hidden="true" />
      <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, email or username"
        aria-label="Search clients" autoFocus />
    </div>
    {error ? <p role="alert" className="admin-new-order__error">{error} <button type="button" onClick={() => reload()}>Try again</button></p>
      : loading && !data ? <SkeletonRows rows={5} label="Loading clients" />
        : !clients.length ? <EmptyState title={query ? "No client matches" : "No active clients"} description={query ? "Try another name or email." : "Add a client in Users first."} />
          : <ul className="admin-new-order__list" aria-label="Clients">
            {clients.map((client) => <li key={client._id}>
              <button type="button" className="admin-new-order__client" onClick={() => onPick(client)}>
                <span className="admin-new-order__avatar" aria-hidden="true">{initial(client.name)}</span>
                <span className="admin-new-order__who">
                  <span className="admin-new-order__name">{client.name || client.username}</span>
                  <span className="admin-new-order__meta">{[client.email, client.username && `@${client.username}`].filter(Boolean).join(" · ")}</span>
                </span>
                {client.allowMonthEndPayment && <span className="admin-new-order__tag">Month-end</span>}
                <span className="admin-new-order__go">Choose</span>
              </button>
            </li>)}
          </ul>}
  </div>;
}

export default function AdminNewOrder() {
  const [client, setClient] = useState(null);
  // Set before the form's first requests go out (layout effects run before any child's effects),
  // and cleared when the admin leaves, so nothing else they do runs as the client.
  useLayoutEffect(() => {
    setOrderFor(client?._id || null);
    return () => setOrderFor(null);
  }, [client]);

  if (!client) return <ClientPicker onPick={setClient} />;
  return <div className="admin-new-order">
    <div className="admin-new-order__for" role="status">
      <span className="admin-new-order__avatar" aria-hidden="true">{initial(client.name)}</span>
      <p>Placing an order for <strong>{client.name || client.username}</strong>{client.email ? <span className="admin-new-order__meta"> {client.email}</span> : null}</p>
      <button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => setClient(null)}>Change client</button>
    </div>
    <NewOrder key={client._id} forClient={{ id: client._id, name: client.name || client.username }} />
  </div>;
}
