import { initialUserListState, userListReducer } from "../../utils/userListState";
import useAsyncResource from "../../hooks/useAsyncResource";
import ActiveFilters from "../../components/ActiveFilters";
import RoleBadge from "../../components/RoleBadge";
import { useCallback, useEffect, useMemo, useReducer, useState } from "react";

import {
  ChevronRight,
  Loader2,
  Plus,
  Power,
  Search,
  Trash2,
  Users,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import adminUserService from "../../services/adminUserService";
import CustomSelect from "../../components/CustomSelect";
import ConfirmDialog from "../../components/ConfirmDialog";
import RowMenu from "../../components/RowMenu";
import { toast } from "sonner";
import { PageHeader, RecordLink, RefreshButton, Stats } from "../../components/dash";

const USERS_PER_BATCH = 20;

const AdminUsers = () => {
  const [deletingUserId, setDeletingUserId] = useState("");
  const [userToDelete, setUserToDelete] = useState(null);

  const [listState, updateList] = useReducer(userListReducer, initialUserListState);
  const { search, statusFilter, roleFilter, visibleCount } = listState;
  const setSearch = useCallback((value) => updateList({ field: "search", value }), []);
  const setStatusFilter = useCallback((value) => updateList({ field: "statusFilter", value }), []);
  const setRoleFilter = useCallback((value) => updateList({ field: "roleFilter", value }), []);
  const setVisibleCount = useCallback((value) => updateList({ field: "visibleCount", value }), []);
  const navigate = useNavigate();

  const readUsers = useCallback(async () => {
    const response = await adminUserService.getUsers();
    return response.users || [];
  }, []);
  const resetPagination = useCallback(() => setVisibleCount(USERS_PER_BATCH), [setVisibleCount]);
  const { data: users, setData: setUsers, loading, error, setError, reload: loadUsers } = useAsyncResource(readUsers,
    { initialData: [], errorMessage: "Unable to load users.", onSuccess: resetPagination });

  const handleDeleteUser = (user) => {
    if (user.role === "admin") {
      return;
    }

    setUserToDelete(user);
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) {
      return;
    }

    const user = userToDelete;
    try {
      setDeletingUserId(user._id);
      setError("");
      await adminUserService.deleteUser(user._id);
      setUsers((current) =>
        current.filter((entry) => entry._id !== user._id),
      );
      toast.success("User deleted successfully.");
    } catch (deleteError) {
      console.error("Delete user error:", deleteError);
      const message =
        deleteError.response?.data?.message || "Unable to delete user.";
      toast.error(message);
    } finally {
      setDeletingUserId("");
      setUserToDelete(null);
    }
  };


  /*
   * Search + filters
   *
   * Filtering happens BEFORE progressive loading so
   * search/filter always works across the complete user list.
   */
  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        !query ||
        user.name?.toLowerCase().includes(query) ||
        user.email?.toLowerCase().includes(query) ||
        user.username?.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && user.isActive) ||
        (statusFilter === "inactive" && !user.isActive);

      const matchesRole = roleFilter === "all" || user.role === roleFilter;

      return matchesSearch && matchesStatus && matchesRole;
    });
  }, [users, search, statusFilter, roleFilter]);

  /*
   * Only render the currently visible batch.
   */
  const visibleUsers = useMemo(() => {
    return filteredUsers.slice(0, visibleCount);
  }, [filteredUsers, visibleCount]);

  const hasMoreUsers = visibleCount < filteredUsers.length;

  /*
   * Reset visible count whenever search/filter changes.
   */

  /*
   * Infinite / scroll-based loading.
   */
  useEffect(() => {
    if (!hasMoreUsers || loading) {
      return;
    }

    const handleScroll = () => {
      const scrollPosition = window.innerHeight + window.scrollY;

      const threshold = document.documentElement.scrollHeight - 500;

      if (scrollPosition >= threshold) {
        setVisibleCount((current) => {
          if (current >= filteredUsers.length) {
            return current;
          }

          return Math.min(current + USERS_PER_BATCH, filteredUsers.length);
        });
      }
    };

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, [hasMoreUsers, loading, filteredUsers.length, setVisibleCount]);

  const activeUsers = users.filter((user) => user.isActive).length;

  const inactiveUsers = users.filter((user) => !user.isActive).length;

  const clientUsers = users.filter((user) => user.role === "client").length;

  const adminUsers = users.filter((user) => user.role === "admin").length;

  const hasFilters =
    Boolean(search.trim()) || statusFilter !== "all" || roleFilter !== "all";

  return (
    <div
      className="
        mx-auto
        max-w-(--page-data)
      "
    >
      <PageHeader title="Accounts" actions={<>
        <RefreshButton onClick={() => loadUsers(true)} busy={loading} />
        <button type="button" onClick={() => navigate("/admin/users/new")} className="dashboard-action dashboard-action--primary"><Plus size={16} aria-hidden="true" />Add user</button>
      </>} />

      {/* =====================================================
          STATS
      ====================================================== */}

      <Stats items={[
          { label: "Accounts", value: users.length },
          { label: "Clients", value: clientUsers },
          { label: "Admins", value: adminUsers },
          { label: "Active", value: activeUsers, hint: inactiveUsers ? `${inactiveUsers} inactive` : undefined },
        ]} />

      {/* =====================================================
          ERROR
      ====================================================== */}

      {error && (
        <div role="alert"
          className="
            mb-6
            flex
            flex-col
            gap-3
            rounded-xl
            border border-danger-border
            bg-danger-bg
            p-5
            sm:flex-row
            sm:items-center
            sm:justify-between
          "
        >
          <p className="text-sm text-danger">{error}</p>

          <button
            type="button"
            onClick={loadUsers}
            className="
              self-start
              text-sm
              font-medium
              text-danger
              underline
              underline-offset-4
              transition
              hover:text-red-800
              sm:self-auto
            "
          >
            Try again
          </button>
        </div>
      )}

      {/* =====================================================
          FILTERS
      ====================================================== */}

      <section className="dash-filters mb-5" aria-label="Filters">
        <div
          className="
            grid
            gap-3
            sm:grid-cols-2
            lg:flex
            lg:flex-row
            lg:items-center
          "
        >
          {/* Search */}

          <div className="relative flex-1 sm:col-span-2">
            <Search
              size={17}
              strokeWidth={1.7}
              className="
                pointer-events-none
                absolute
                left-4
                top-1/2
                z-10
                -translate-y-1/2
                text-text-subtle
              "
            />

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, email or username..."
              className="
                h-10
                w-full
                rounded-xl
                border border-border
                bg-surface-soft
                pl-11
                pr-4
                text-sm
                text-text-primary
                outline-none
                transition-all
                duration-200
                placeholder:text-text-subtle
                hover:border-border-strong
                hover:bg-white
                focus:border-zinc-400
                focus:bg-white
                focus:ring-2
                focus:ring-zinc-900/5
              "
            />
          </div>

          {/* Status */}

          <div
            className="
              w-full
              lg:w-[176px]
              lg:shrink-0
            "
          >
            <CustomSelect compact aria-label="Filter users by status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                {
                  value: "all",
                  label: "All statuses",
                },
                {
                  value: "active",
                  label: "Active",
                },
                {
                  value: "inactive",
                  label: "Inactive",
                },
              ]}
            />
          </div>

          {/* Role */}

          <div
            className="
              w-full
              lg:w-[176px]
              lg:shrink-0
            "
          >
            <CustomSelect compact aria-label="Filter users by role"
              value={roleFilter}
              onChange={setRoleFilter}
              options={[
                {
                  value: "all",
                  label: "All roles",
                },
                {
                  value: "client",
                  label: "Clients",
                },
                {
                  value: "employee",
                  label: "Employees",
                },
                {
                  value: "admin",
                  label: "Admins",
                },
              ]}
            />
          </div>
        </div>

        {/* Results */}

        <div
          className="
            mt-4
            flex
            items-center
            justify-between
            border-t
            border-zinc-100
            pt-4
          "
        >
          <p className="text-xs text-text-subtle">
            Showing{" "}
            <span className="font-medium text-text-secondary">
              {visibleUsers.length}
            </span>{" "}
            of{" "}
            <span className="font-medium text-text-secondary">
              {filteredUsers.length}
            </span>{" "}
            matching users
          </p>


        </div>
        <ActiveFilters filters={[{ label: "Search", value: search.trim() }, { label: "Status", value: statusFilter === "all" ? "" : statusFilter }, { label: "Role", value: roleFilter === "all" ? "" : roleFilter }]} onClear={() => { setSearch(""); setStatusFilter("all"); setRoleFilter("all"); }} />
      </section>

      {/* =====================================================
          LOADING
      ====================================================== */}

      {loading ? (
        <div role="status" aria-label="Loading users"
          className="
            flex
            min-h-[350px]
            items-center
            justify-center
            rounded-xl
            border border-border
            bg-white
          "
        >
          <div
            className="
              flex
              flex-col
              items-center
              gap-4
              text-center
            "
          >
            <div
              className="
                flex h-12 w-12
                items-center justify-center
                rounded-xl
                border border-border
                bg-surface-soft
              "
            >
              <Loader2 size={19} className="animate-spin text-text-subtle" />
            </div>

            <div>
              <p className="text-sm font-medium text-text-secondary">Loading users</p>

              <p className="mt-1 text-xs text-text-subtle">
                Fetching account data...
              </p>
            </div>
          </div>
        </div>
      ) : error && filteredUsers.length === 0 ? null : filteredUsers.length === 0 ? (
        <EmptyUsers hasFilters={hasFilters} onClear={() => { setSearch(""); setStatusFilter("all"); setRoleFilter("all"); }} />
      ) : (
        <>
          {/* =================================================
              DESKTOP TABLE
          ================================================== */}

          <div
            className="
              hidden
              overflow-x-auto
              rounded-xl
              border border-border
              bg-white
              lg:block
            "
          >
            <div className="min-w-[760px]">
            <div
              className="
                grid
                grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_96px_104px_88px_152px]
                gap-3
                border-b
                border-border
                bg-surface-soft
                px-6
                py-4
                text-xs
                font-medium
                text-text-muted
              "
            >
              <span>User</span>
              <span>Username</span>
              <span>Role</span>
              <span>Joined</span>
              <span>Account</span>
              <span className="text-right">Actions</span>
            </div>

            <div>
              {visibleUsers.map((user) => (
                <UserTableRow
                  key={user._id}
                  user={user}
                  onStatusChange={loadUsers}
                  onDelete={handleDeleteUser}
                  deleting={deletingUserId === user._id}
                />
              ))}
            </div>
            </div>
          </div>

          {/* =================================================
              MOBILE CARDS
          ================================================== */}

          <div className="grid gap-3 md:grid-cols-2 lg:hidden">
            {visibleUsers.map((user) => (
              <UserMobileCard
                key={user._id}
                user={user}
                onStatusChange={loadUsers}
                onDelete={handleDeleteUser}
                deleting={deletingUserId === user._id}
              />
            ))}
          </div>

          {/* =================================================
              LOADING MORE
          ================================================== */}

          {hasMoreUsers && (
            <div
              className="
                flex
                items-center
                justify-center
                py-10
              "
            >
              <div
                className="
                  flex
                  items-center
                  gap-3
                  text-sm
                  text-text-subtle
                "
              >
                <Loader2 size={17} className="animate-spin" />
                Loading more users...
              </div>
            </div>
          )}

          {/* =================================================
              ALL USERS LOADED
          ================================================== */}

          {!hasMoreUsers && filteredUsers.length > USERS_PER_BATCH && (
            <div className="py-8 text-center">
              <p className="text-xs text-text-subtle">
                Showing all {filteredUsers.length} users
              </p>
            </div>
          )}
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
