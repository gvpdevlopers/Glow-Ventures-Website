import useAsyncResource from "../../hooks/useAsyncResource";
import ActiveFilters from "../../components/ActiveFilters";
import RoleBadge from "../../components/RoleBadge";
import { useCallback, useMemo, useState } from "react";

import {
  ChevronRight,
  Loader2,
  Plus,
  Power,
  Trash2,
  Users,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import adminUserService from "../../services/adminUserService";
import CustomSelect from "../../components/CustomSelect";
import ConfirmDialog from "../../components/ConfirmDialog";
import RowMenu from "../../components/RowMenu";
import { toast } from "sonner";
import { CompactBand, RecordLink, RefreshButton } from "../../components/dash";
import Pagination from "../../components/dash/Pagination";
import usePaged from "../../components/dash/usePaged";
import { ListLoading, ListSearch, QuickViews, SortButton, PhoneFilters } from "../../components/dash/list";
import { columnSort, sortItems, useListParams } from "../../components/dash/listState";

const DEFAULTS = { q: "", status: "all", role: "all", sort: "-joined" };
const ALLOWED = { status: ["all", "active", "inactive"], role: ["all", "client", "employee", "admin"], sort: ["name", "-name", "joined", "-joined"] };
const SORT_OPTIONS = [
  { value: "-joined", label: "Newest first" }, { value: "joined", label: "Oldest first" },
  { value: "name", label: "Name, A to Z" }, { value: "-name", label: "Name, Z to A" },
];
const SORT_BY = { name: (user) => user.name || user.username || "", joined: (user) => new Date(user.createdAt || 0).getTime() };
const ROLE_LABEL = { client: "Clients", employee: "Employees", admin: "Admins" };

const AdminUsers = () => {
  const [deletingUserId, setDeletingUserId] = useState("");
  const [userToDelete, setUserToDelete] = useState(null);
  const { filters, setFilter, setFilters, clear, filterCount, active: hasFilters } = useListParams(DEFAULTS, ALLOWED);
  const navigate = useNavigate();

  const readUsers = useCallback(async () => {
    const response = await adminUserService.getUsers();
    return response.users || [];
  }, []);
  const { data: users, setData: setUsers, loading, error, setError, reload: loadUsers } = useAsyncResource(readUsers,
    { initialData: [], errorMessage: "Unable to load users." });

  const handleDeleteUser = (user) => {
    if (user.role === "admin") return;
    setUserToDelete(user);
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;
    const user = userToDelete;
    try {
      setDeletingUserId(user._id);
      setError("");
      await adminUserService.deleteUser(user._id);
      setUsers((current) => current.filter((entry) => entry._id !== user._id));
      toast.success("User deleted successfully.");
    } catch (deleteError) {
      console.error("Delete user error:", deleteError);
      toast.error(deleteError.response?.data?.message || "Unable to delete user.");
    } finally {
      setDeletingUserId("");
      setUserToDelete(null);
    }
  };

  // Search and filters run over the whole list, then it is sorted and shown a page at a time.
  const matches = useCallback((user, { q, status, role }) => {
    const query = q.trim().toLowerCase();
    return (!query || [user.name, user.email, user.username].some((value) => value?.toLowerCase().includes(query)))
      && (status === "all" || (status === "active" ? user.isActive : !user.isActive))
      && (role === "all" || user.role === role);
  }, []);
  const filteredUsers = useMemo(() => sortItems(users.filter((user) => matches(user, filters)), filters.sort, SORT_BY), [users, filters, matches]);
  const paged = usePaged(filteredUsers, { size: 25, resetKey: JSON.stringify({ ...filters, sort: undefined }) });

  const count = (status, role) => users.filter((user) => matches(user, { q: "", status, role })).length;
  const inactive = count("inactive", "all");
  const views = [
    { key: "all", label: "All accounts", status: "all", role: "all" },
    { key: "client", label: "Clients", status: "all", role: "client" },
    { key: "employee", label: "Employees", status: "all", role: "employee" },
    { key: "admin", label: "Admins", status: "all", role: "admin" },
    { key: "inactive", label: "Inactive", status: "inactive", role: "all" },
  ].map((view) => ({ ...view, count: count(view.status, view.role), active: !filters.q.trim() && filters.status === view.status && filters.role === view.role,
    onSelect: () => setFilters((current) => ({ ...current, q: "", status: view.status, role: view.role })) }));
  const sortColumn = (key, first) => { const { state, next } = columnSort(filters.sort, key, { first }); return { state, onSort: () => setFilter("sort", next) }; };
  const line = loading && !users.length ? "Loading accounts…"
    : `${users.length.toLocaleString("en-IN")} ${users.length === 1 ? "account" : "accounts"}, ${count("all", "client")} clients, ${inactive} inactive.`;

  return (
    <>
    <CompactBand start title="Accounts" line={line} actions={<>
      <RefreshButton onClick={() => loadUsers(true)} busy={loading} />
      <button type="button" onClick={() => navigate("/admin/users/new")} className="dashboard-action dashboard-action--primary"><Plus size={16} aria-hidden="true" />Add user</button>
    </>} />
    <div className="max-w-(--page-data)">
      {error && <div role="alert" className="mb-6 flex flex-col gap-3 rounded-xl border border-danger-border bg-danger-bg p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-danger">{error}</p>
        <button type="button" onClick={() => loadUsers()} className="self-start text-sm font-medium text-danger underline underline-offset-4 hover:text-red-800 sm:self-auto">Try again</button>
      </div>}

      <QuickViews views={views} loading={loading} />

      <section className="dash-filters mb-5" aria-label="Filters">
        {/* Phones: search on its own line, then the menus two by two. */}
        <div className="grid grid-cols-2 gap-3 lg:flex lg:flex-row lg:items-center">
          <div className="col-span-2 flex min-w-0 flex-1"><ListSearch value={filters.q} onChange={(value) => setFilter("q", value)} label="Search accounts" placeholder="Search by name, email or username..." /></div>
          <PhoneFilters count={filterCount}>
          <div className="min-w-0 lg:w-[176px] lg:shrink-0">
            <CustomSelect compact aria-label="Filter accounts by status" value={filters.status} onChange={(value) => setFilter("status", value)}
              options={[{ value: "all", label: "All statuses" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
          </div>
          <div className="min-w-0 lg:w-[176px] lg:shrink-0">
            <CustomSelect compact aria-label="Filter accounts by role" value={filters.role} onChange={(value) => setFilter("role", value)}
              options={[{ value: "all", label: "All roles" }, { value: "client", label: "Clients" }, { value: "employee", label: "Employees" }, { value: "admin", label: "Admins" }]} />
          </div>
          {/* Phones and tablets have no column headings to sort by, so they get a sort menu. */}
          <div className="col-span-2 min-w-0 lg:hidden">
            <CustomSelect compact aria-label="Sort accounts" value={filters.sort} onChange={(value) => setFilter("sort", value)} options={SORT_OPTIONS} />
          </div>
          </PhoneFilters>
        </div>
        <ActiveFilters filters={[{ label: "Search", value: filters.q.trim() }, { label: "Status", value: filters.status === "all" ? "" : filters.status === "active" ? "Active" : "Inactive" },
          { label: "Role", value: ROLE_LABEL[filters.role] || "" }]} onClear={clear} />
      </section>

      {loading ? <ListLoading label="Loading accounts" />
        : error && filteredUsers.length === 0 ? null : filteredUsers.length === 0 ? (
        <EmptyUsers hasFilters={hasFilters} onClear={clear} />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-border bg-white lg:block">
            <div className="min-w-[760px]">
              <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_96px_104px_88px_152px] gap-3 border-b border-border bg-surface-soft px-6 py-3 text-xs font-medium text-text-muted">
                <SortButton label="User" {...sortColumn("name", "asc")} />
                <span>Username</span>
                <span>Role</span>
                <SortButton label="Joined" {...sortColumn("joined", "desc")} ascending="oldest first" descending="newest first" />
                <span>Account</span>
                <span className="text-right">Actions</span>
              </div>
              <div>
                {paged.pageItems.map((user) => <UserTableRow key={user._id} user={user} onStatusChange={loadUsers} onDelete={handleDeleteUser} deleting={deletingUserId === user._id} />)}
              </div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:hidden">
            {paged.pageItems.map((user) => <UserMobileCard key={user._id} user={user} onStatusChange={loadUsers} onDelete={handleDeleteUser} deleting={deletingUserId === user._id} />)}
          </div>

          <Pagination paged={paged} label="accounts" className="mt-4" />
        </>
      )}
      <ConfirmDialog
        open={Boolean(userToDelete)}
        title="Delete this user?"
        description={`Delete ${userToDelete?.name || "this user"}? This action cannot be undone.`}
        confirmLabel="Delete user"
        destructive
        loading={Boolean(deletingUserId)}
        onConfirm={confirmDeleteUser}
        onCancel={() => setUserToDelete(null)}
      />
    </div>
    </>
  );
};

/* =========================================================
   DESKTOP USER ROW
========================================================= */

const UserStatusAction = ({ user, onStatusChange, iconOnly = false, disabled = false }) => {
  const [updating, setUpdating] = useState(false);
  const action = user.isActive ? "Disable" : "Enable";
  const toggleStatus = async () => {
    if (updating || disabled) return;
    try {
      setUpdating(true);
      await adminUserService.updateUserStatus(user._id, !user.isActive);
      await onStatusChange();
      toast.success(`Account ${user.isActive ? "disabled" : "enabled"} successfully.`);
    } catch (error) {
      console.error("Update user status error:", error);
      toast.error(error.response?.data?.message || "Unable to update account status.");
    } finally {
      setUpdating(false);
    }
  };
  if (user.role === "admin") return null;
  return (
    <button type="button" onClick={toggleStatus} disabled={updating || disabled}
      aria-label={`${action} ${user.name || user.username || "user"}`} title={`${action} account`}
      className={`dashboard-action dashboard-action--secondary ${iconOnly ? "dashboard-action--icon" : ""}`}>
      {updating ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> :
        iconOnly ? <Power size={16} aria-hidden="true" /> : action}
    </button>
  );
};

const UserTableRow = ({ user, onStatusChange, onDelete, deleting }) => {
  return (
    <div data-record-row
      className="
        group
        grid
        grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_96px_104px_88px_152px]
        gap-3
        items-center
        border-b
        border-zinc-100
        px-6
        py-5
        last:border-b-0
        transition
        duration-200
        hover:bg-surface-soft
      "
    >
      {/* User */}

      <div
        className="
          flex
          min-w-0
          items-center
          gap-3
        "
      >
        <UserAvatar user={user} />

        <div className="min-w-0">
          <p data-record-title title={user.name || "Unnamed user"}
            className="
              truncate
              text-sm
              font-medium
              text-text-primary
            "
          >
            {user.name || "Unnamed user"}
          </p>

          <p title={user.email || ""}
            className="
              mt-1
              truncate
              text-xs
              text-text-subtle
            "
          >
            {user.email || "—"}
          </p>
        </div>
      </div>

      {/* Username */}

      <p title={user.username || ""}
        className="
          truncate
          pr-4
          text-sm
          text-text-muted
        "
      >
        @{user.username || "—"}
      </p>

      {/* Role */}

      <div>
        <RoleBadge role={user.role} isOwner={user.isOwner} />
      </div>

      {/* Joined */}
      <p className="whitespace-nowrap text-xs text-text-muted">{formatDate(user.createdAt)}</p>
      {/* Account */}
      <div><StatusBadge isActive={user.isActive} /></div>

      {/* Action */}

      <div className="table-actions">
        <RecordLink title={user.name || "Unnamed user"}
          to={`/admin/users/${user._id}`}
          className="dashboard-action dashboard-action--secondary dashboard-action--icon group/view"
          title="View user"
          aria-label={`View ${user.name || "user"}`}
        >
          <ChevronRight
            size={16}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        </RecordLink>
        <UserStatusAction user={user} onStatusChange={onStatusChange} iconOnly disabled={deleting} />
        {user.role !== "admin" && (deleting
          ? <span className="dashboard-action dashboard-action--icon row-menu__trigger" aria-label="Deleting"><Loader2 size={15} className="animate-spin" aria-hidden="true" /></span>
          : <RowMenu label={`More actions for ${user.name || "user"}`} items={[{ key: "delete", label: "Delete user", icon: Trash2, tone: "danger", onSelect: () => onDelete(user) }]} />)}
      </div>
    </div>
  );
};

/* =========================================================
   MOBILE USER CARD
========================================================= */

const UserMobileCard = ({ user, onStatusChange, onDelete, deleting }) => {
  return (
    <div data-record-row
      className="
        group
        rounded-xl
        border border-border
        bg-white
        p-5
        transition-all
        duration-(--hub-move)
        hover:border-border-strong
      "
    >
      <div
        className="
          flex
          items-start
          justify-between
          gap-4
        "
      >
        <div
          className="
            flex
            min-w-0
            items-center
            gap-3
          "
        >
          <UserAvatar user={user} />

          <div className="min-w-0">
            <p data-record-title
              className="
                truncate
                text-sm
                font-medium
                text-text-primary
              "
            >
              {user.name || "Unnamed user"}
            </p>

            <p
              className="
                mt-1
                truncate
                text-xs
                text-text-subtle
              "
            >
              {user.email || "—"}
            </p>
          </div>
        </div>

        <StatusBadge isActive={user.isActive} />
      </div>

      <div
        className="
          mt-5
          grid
          grid-cols-2
          gap-4
          border-t
          border-zinc-100
          pt-4
        "
      >
        <div>
          <p
            className="
              text-xs
              font-medium
              text-text-muted
            "
          >
            Username
          </p>

          <p
            className="
              mt-1
              truncate
              text-sm
              text-text-body
            "
          >
            @{user.username || "—"}
          </p>
        </div>

        <div>
          <p
            className="
              text-xs
              font-medium
              text-text-muted
            "
          >
            Role
          </p>

          <div className="mt-1">
            <RoleBadge role={user.role} isOwner={user.isOwner} />
          </div>
        </div>

        <div>
          <p
            className="
              text-xs
              font-medium
              text-text-muted
            "
          >
            Joined
          </p>

          <p className="mt-1 text-sm text-text-muted">
            {formatDate(user.createdAt)}
          </p>
        </div>

        <div>
          <p
            className="
              text-xs
              font-medium
              text-text-muted
            "
          >
            Account
          </p>

          <p className="mt-1 text-sm text-text-muted">
            {user.isActive ? "Active" : "Inactive"}
          </p>
        </div>
      </div>

      <div className="mt-5 flex gap-2">
        <RecordLink title={user.name || "Unnamed user"}
          to={`/admin/users/${user._id}`}
          className="dashboard-action dashboard-action--primary
            group/view
            flex
            flex-1
            items-center
            justify-center
            gap-2
            rounded-xl
            border border-border
            bg-white
            py-3
            text-sm
            font-medium
            text-text-body
            transition-all
            duration-200
            hover:border-zinc-900
            hover:bg-zinc-900
            hover:text-white
          "
        >
          View User
          <ChevronRight
            size={16}
            className="
              transition-transform
              duration-200
              group-hover/view:translate-x-0.5
            "
          />
        </RecordLink>

        <UserStatusAction user={user} onStatusChange={onStatusChange} disabled={deleting} />

        {user.role !== "admin" && (deleting
          ? <span className="dashboard-action dashboard-action--icon row-menu__trigger" aria-label="Deleting"><Loader2 size={15} className="animate-spin" aria-hidden="true" /></span>
          : <RowMenu label={`More actions for ${user.name || "user"}`} items={[{ key: "delete", label: "Delete user", icon: Trash2, tone: "danger", onSelect: () => onDelete(user) }]} />)}
      </div>
    </div>
  );
};

/* =========================================================
   AVATAR
========================================================= */

const UserAvatar = ({ user }) => {
  const initial = user.name?.charAt(0)?.toUpperCase() || "U";

  return (
    <div
      className="
        flex h-10 w-10
        shrink-0
        items-center justify-center
        rounded-xl
        border border-border
        bg-surface-soft
        text-sm
        font-semibold
        text-text-muted
      "
    >
      {initial}
    </div>
  );
};

/* =========================================================
   STATUS BADGE
========================================================= */

const StatusBadge = ({ isActive }) => {
  return (
    <span
      className={`
        inline-flex
        items-center
        gap-1.5
        rounded-full
        border
        px-2.5
        py-1
        text-xs
        font-medium
        ${
          isActive
            ? `
              border-emerald-200
              bg-emerald-50
              text-emerald-700
            `
            : `
              border-danger-border
              bg-danger-bg
              text-danger
            `
        }
      `}
    >
      <span
        className={`
          h-1.5
          w-1.5
          rounded-full
          ${isActive ? "bg-emerald-500" : "bg-red-500"}
        `}
      />

      {isActive ? "Active" : "Inactive"}
    </span>
  );
};

/* =========================================================
   ROLE BADGE
========================================================= */



/* =========================================================
   EMPTY STATE
========================================================= */

const EmptyUsers = ({ hasFilters, onClear }) => {
  return (
    <div
      className="
        relative
        flex
        min-h-[350px]
        flex-col
        items-center
        justify-center
        overflow-hidden
        rounded-xl
        border border-border
        bg-white
        px-6
        text-center
      "
    >

      <div className="relative">
        <div
          className="
            flex h-14 w-14
            items-center justify-center
            rounded-xl
            border border-border
            bg-surface-soft
            text-text-subtle
          "
        >
          <Users size={22} strokeWidth={1.6} />
        </div>

        <h2
          className="
            mt-5
            text-lg
            font-medium
            text-text-primary
          "
        >
          {hasFilters ? "No users found" : "No users yet"}
        </h2>

        <p
          className="
            mt-2
            max-w-sm
            text-sm
            leading-6
            text-text-muted
          "
        >
          {hasFilters
            ? "Try adjusting your search or filters."
            : "Registered users will appear here."}
        </p>
        {hasFilters && <button type="button" onClick={onClear} className="dashboard-action dashboard-action--secondary mt-4">Clear filters</button>}
      </div>
    </div>
  );
};

/* =========================================================
   HELPERS
========================================================= */

const formatDate = (date) => {
  if (!date) {
    return "—";
  }

  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export default AdminUsers;
