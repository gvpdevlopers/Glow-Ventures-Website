import FormFeedback from "../../components/FormFeedback";
import Modal from "../../components/Modal";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { MessageSquareText, Trash2, X } from "lucide-react";

import useHiddenIds from "../../hooks/useHiddenIds";
import { withUndo } from "../../utils/undo";
import CustomSelect from "../../components/CustomSelect";
import contactSubmissionService from "../../services/contactSubmissionService";
import { CompactBand, RefreshButton, SkeletonLine } from "../../components/dash";
import { ListSearch, QuickViews } from "../../components/dash/list";
import Pagination from "../../components/dash/Pagination";
import usePaged from "../../components/dash/usePaged";
import { SkeletonTable, SkeletonText } from "../../components/dash/Skeleton";

const STATUS_OPTIONS = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "in_progress", label: "In progress" },
  { value: "converted", label: "Converted" },
  { value: "closed", label: "Closed" },
];

// Tinted like every other status: amber while a new enquiry waits for a reply, blue while it is being
// followed up, green once converted, grey once closed.
const STATUS_STYLES = {
  new: "bg-warning-bg text-warning",
  contacted: "bg-info-bg text-info",
  in_progress: "bg-info-bg text-info",
  converted: "bg-success-bg text-success",
  closed: "bg-surface-muted text-text-secondary",
};

// The list and its details sit side by side from 1024px; narrower screens open the details in a dialog.
const WIDE = "(min-width: 1024px)";
const subscribeWide = (onChange) => { const query = window.matchMedia(WIDE); query.addEventListener("change", onChange); return () => query.removeEventListener("change", onChange); };
const useWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => true);

// Shows the start and the last three digits; the full number is one click away.
const maskPhone = (phone = "") => {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return phone;
  return `${phone.trim().slice(0, phone.trim().startsWith("+") ? 3 : 0)} ${digits.slice(phone.trim().startsWith("+") ? 2 : 0, (phone.trim().startsWith("+") ? 2 : 0) + 2)}••• ••${digits.slice(-3)}`.trim();
};

const shortDate = (value) => {
  const date = new Date(value || "");
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const formatDate = (value) => {
  if (!value) {
    return "Date unavailable";
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
};

const formatStatus = (status) =>
  STATUS_OPTIONS.find((option) => option.value === status)?.label || status;

const AdminContactSubmissions = () => {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  // ?status=new (from Home) opens the list on enquiries waiting for a first reply.
  const [statusFilter, setStatusFilter] = useState(() => {
    const wanted = new URLSearchParams(window.location.search).get("status");
    return STATUS_OPTIONS.some((option) => option.value === wanted) ? wanted : "all";
  });
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  // Deleted enquiries are hidden at once and removed when the Undo toast closes.
  const [hiddenSubmissions, hideSubmission] = useHiddenIds();
  const [detailsFeedback, setDetailsFeedback] = useState(null);
  const [selectedId, setSelectedId] = useState("");
  const wide = useWide();

  const loadSubmissions = async () => {
    try {
      const data = await contactSubmissionService.getContactSubmissions();
      setSubmissions(data.submissions);
      setError("");
    } catch (loadError) {
      console.error("Get contact submissions error:", loadError);
      setError(
        loadError.response?.data?.message ||
          "Unable to load contact submissions.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isCurrent = true;

    contactSubmissionService
      .getContactSubmissions()
      .then((data) => {
        if (isCurrent) {
          setSubmissions(data.submissions);
          setError("");
        }
      })
      .catch((loadError) => {
        if (isCurrent) {
          console.error("Get contact submissions error:", loadError);
          setError(
            loadError.response?.data?.message ||
              "Unable to load contact submissions.",
          );
        }
      })
      .finally(() => {
        if (isCurrent) {
          setLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  const refreshSubmissions = () => {
    setLoading(true);
    setError("");
    loadSubmissions();
  };

  const filteredSubmissions = useMemo(() => {
    const query = search.trim().toLowerCase();

    return submissions.filter((submission) => !hiddenSubmissions.has(submission._id)).filter((submission) => {
      const matchesSearch =
        !query ||
        [
          submission.name,
          submission.email,
          submission.phone,
          submission.company,
          submission.service,
          submission.message,
        ].some((value) => value?.toLowerCase().includes(query));

      return (
        matchesSearch &&
        (statusFilter === "all" || submission.status === statusFilter)
      );
    });
  }, [hiddenSubmissions, search, statusFilter, submissions]);

  const openDetails = async (submissionId) => {
    setSelectedId(submissionId);
    if (!window.matchMedia(WIDE).matches) setDetailsOpen(true);
    setDetailsLoading(true);
    setDetailsFeedback(null);
    setDetailsError("");
    setSelectedSubmission(null);

    try {
      const data =
        await contactSubmissionService.getContactSubmissionById(submissionId);
      setSelectedSubmission(data.submission);
    } catch (loadError) {
      console.error("Get contact submission details error:", loadError);
      setDetailsError(
        loadError.response?.data?.message ||
          "Unable to load this contact submission.",
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  // The status changes at once and is sent when its Undo toast closes (owner decision D3).
  const updateStatus = (status) => {
    if (!selectedSubmission || status === selectedSubmission.status) {
      return;
    }
    const before = selectedSubmission;
    const show = (next) => {
      setSelectedSubmission((current) => (current?._id === next._id ? next : current));
      setSubmissions((current) => current.map((submission) => (submission._id === next._id ? next : submission)));
    };
    setDetailsFeedback(null);
    show({ ...before, status });
    withUndo({
      key: `contact:${before._id}`,
      message: `Marked ${STATUS_OPTIONS.find((option) => option.value === status)?.label.toLowerCase() || status}.`,
      description: before.name || before.email || undefined,
      commit: () => contactSubmissionService.updateContactSubmissionStatus(before._id, status),
      undo: () => show(before),
      done: (data) => { if (data?.submission) show(data.submission); },
    });
  };

  const deleteSubmission = (submission) => {
    if (!submission) return;
    setDetailsOpen(false);
    setSelectedSubmission(null);
    setSelectedId("");
    hideSubmission(submission._id);
    withUndo({
      message: `Enquiry from ${submission.name || submission.email || "this person"} deleted.`,
      commit: () => contactSubmissionService.deleteContactSubmission(submission._id),
      undo: () => hideSubmission(submission._id, false),
      done: () => setSubmissions((current) => current.filter((item) => item._id !== submission._id)),
    });
  };

  const paged = usePaged(filteredSubmissions, { size: 20, resetKey: `${search}|${statusFilter}` });
  const shown = submissions.filter((submission) => !hiddenSubmissions.has(submission._id));
  const views = [{ value: "all", label: "All enquiries" }, ...STATUS_OPTIONS].map((option) => ({
    key: option.value, label: option.label,
    count: option.value === "all" ? shown.length : shown.filter((submission) => submission.status === option.value).length,
    active: !search.trim() && statusFilter === option.value,
    onSelect: () => { setSearch(""); setStatusFilter(option.value); },
  }));
  const fresh = shown.filter((submission) => submission.status === "new").length;

  // On wide screens the first enquiry on the page is shown until another is picked.
  const firstId = paged.pageItems[0]?._id || "";
  useEffect(() => {
    if (!wide || loading || !firstId) return;
    if (selectedId && paged.pageItems.some((item) => item._id === selectedId)) return;
    // Loads the remote details for the shown enquiry; openDetails is recreated each render, the ids are what matter.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    openDetails(firstId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wide, loading, firstId, selectedId]);

  const details = <SubmissionDetails submission={selectedSubmission} loading={detailsLoading} error={detailsError}
    feedback={detailsFeedback} onStatus={updateStatus} onDelete={deleteSubmission} />;

  return (
    <>
    <CompactBand start title="Contact forms"
      line={loading && !submissions.length ? <SkeletonLine label="Loading enquiries" /> : `${shown.length} ${shown.length === 1 ? "enquiry" : "enquiries"} · ${fresh} new`}
      actions={<RefreshButton onClick={() => loadSubmissions()} busy={loading} />} />
    <div className="w-full max-w-(--page-data)">

      {error && (
        <div
          className="mb-5 flex flex-col gap-3 rounded-xl border border-danger-border bg-danger-bg p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={refreshSubmissions}
            className="self-start font-semibold underline underline-offset-4 sm:self-auto"
          >
            Try again
          </button>
        </div>
      )}

      <QuickViews views={views} loading={loading && !submissions.length} />
      <section className="dash-filters mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]" aria-label="Filters">
        <ListSearch value={search} onChange={setSearch} label="Search contact submissions" placeholder="Search name, email, service or message..." />
        <CustomSelect compact aria-label="Filter submissions by status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "all", label: "All statuses" },
            ...STATUS_OPTIONS,
          ]}
        />
      </section>

      {loading && submissions.length === 0 ? (
        <SkeletonTable rows={6} columns={4} label="Loading contact submissions" />
      ) : filteredSubmissions.length ? (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <div className="min-w-0">
            <ul className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-border bg-white" aria-label="Enquiries">
              {paged.pageItems.map((submission) => {
                const current = wide && submission._id === selectedId;
                return (
                  <li key={submission._id} data-saved-key={`contact:${submission._id}`}>
                    <button type="button" onClick={() => openDetails(submission._id)} aria-current={current || undefined}
                      className={`block w-full px-5 py-4 text-left transition hover:bg-surface-soft/70 ${current ? "bg-surface-muted hover:bg-surface-muted" : ""}`}>
                      <span className="flex items-start justify-between gap-3">
                        <span className="min-w-0">
                          <span className="block truncate text-[0.9375rem] font-semibold text-text-primary">{submission.name}</span>
                          <span className="mt-0.5 block truncate text-[0.8125rem] text-text-secondary">{[submission.service, submission.company].filter(Boolean).join(" · ")}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1.5">
                          <StatusBadge status={submission.status} />
                          <span className="text-xs text-text-muted">{shortDate(submission.createdAt)}</span>
                        </span>
                      </span>
                      {submission.message && <span className="mt-2 line-clamp-1 break-words text-[0.8125rem] text-text-secondary">{submission.message}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
            <Pagination paged={paged} label="enquiries" className="mt-4" />
          </div>
          {wide && <section aria-label="Enquiry details" className="sticky top-[calc(var(--hub-sticky-top,4.5rem)+1.5rem)] min-w-0 rounded-xl border border-border bg-white p-6">{details}</section>}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border-strong bg-white px-5 py-14 text-center">
          <MessageSquareText
            size={22}
            className="mx-auto text-text-subtle"
            aria-hidden="true"
          />
          <h3 className="mt-4 text-sm font-semibold text-text-primary">
            {error && submissions.length === 0
              ? "Unable to load enquiries"
              : submissions.length
              ? "No matching enquiries"
              : "No enquiries yet"}
          </h3>
          <p className="mt-1 text-sm text-text-muted">
            {error && submissions.length === 0
              ? "Please try loading the contact submissions again."
              : submissions.length
              ? "Try a different search or status filter."
              : "New contact form submissions will appear here."}
          </p>
        </div>
      )}

      <Modal open={detailsOpen && !wide} titleId="contact-submission-title" onClose={() => setDetailsOpen(false)} className="max-w-2xl">
        <div className="relative">
          <button
            type="button"
            onClick={() => setDetailsOpen(false)}
            className="absolute right-0 top-0 flex h-10 w-10 items-center justify-center rounded-full border border-border text-text-muted transition hover:bg-surface-soft hover:text-text-primary"
            aria-label="Close submission details"
          >
            <X size={18} aria-hidden="true" />
          </button>
          {details}
        </div>
      </Modal>

    </div>
    </>
  );
};

/* One enquiry: who, what they asked about and how to reach them, then its follow-up status. */
const SubmissionDetails = ({ submission, loading, error, feedback, onStatus, onDelete }) => {
  const [showPhone, setShowPhone] = useState(false);
  const [phoneFor, setPhoneFor] = useState("");
  if (submission && phoneFor !== submission._id) { setPhoneFor(submission._id); setShowPhone(false); }
  if (loading) return <SkeletonText lines={6} label="Loading the enquiry" />;
  if (error) return <div className="rounded-xl border border-danger-border bg-danger-bg p-4 text-sm text-red-700" role="alert">{error}</div>;
  if (!submission) return <p className="py-10 text-center text-sm text-text-muted">Pick an enquiry to see its details.</p>;
  return <>
    <div className="mt-1 flex flex-wrap items-center gap-3 pr-12 lg:pr-0">
      <h2 id="contact-submission-title" className="break-words font-display text-2xl font-semibold tracking-tight text-text-primary">{submission.name}</h2>
      <StatusBadge status={submission.status} />
    </div>
    <dl className="mt-5 grid gap-x-6 gap-y-4 border-y border-zinc-100 py-5 sm:grid-cols-2">
      <DetailValue label="Service interest" value={submission.service} />
      {submission.company && <DetailValue label="Company" value={submission.company} />}
      <DetailValue label="Email" value={submission.email} href={`mailto:${submission.email}`} />
      <div className="min-w-0">
        <dt className="text-[0.8125rem] text-text-secondary">Phone</dt>
        <dd className="mt-1 flex flex-wrap items-center gap-x-3 text-[0.9375rem] text-text-primary">
          {showPhone ? <a href={`tel:${submission.phone}`} className="hover:underline">{submission.phone}</a> : <span className="tabular-nums">{maskPhone(submission.phone)}</span>}
          <button type="button" onClick={() => setShowPhone((value) => !value)} className="text-[0.8125rem] font-medium text-text-secondary underline underline-offset-4 hover:text-text-primary">{showPhone ? "Hide" : "Show number"}</button>
        </dd>
      </div>
      <DetailValue label="Received" value={formatDate(submission.createdAt)} />
    </dl>
    {/* Project details are optional on the enquiry form. */}
    <div className="mt-5">
      <h3 className="text-[0.8125rem] text-text-secondary">Message</h3>
      <p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-surface-soft p-4 text-sm leading-7 text-text-primary">{submission.message || "No message left."}</p>
    </div>
    <div className="mt-6 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <div>
        <p className="mb-2 text-[0.8125rem] text-text-secondary">Follow-up status</p>
        <CustomSelect aria-label="Submission status" value={submission.status} onChange={onStatus} options={STATUS_OPTIONS} />
      </div>
      <button type="button" onClick={() => onDelete(submission)} className="dashboard-action dashboard-action--destructive">
        <Trash2 size={16} aria-hidden="true" />
        Delete
      </button>
    </div>
    <FormFeedback message={feedback?.message} tone={feedback?.tone} />
  </>;
};

const StatusBadge = ({ status }) => (
  <span className={`inline-flex shrink-0 items-center rounded-md px-2.5 py-1 text-[0.8125rem] font-medium leading-tight ${STATUS_STYLES[status] || STATUS_STYLES.closed}`}>
    {formatStatus(status)}
  </span>
);

const DetailValue = ({ label, value, href }) => (
  <div className="min-w-0">
    <dt className="text-[0.8125rem] text-text-secondary">{label}</dt>
    <dd className="mt-1 min-w-0 text-[0.9375rem] text-text-primary">
      {href ? <a href={href} className="block truncate hover:underline">{value}</a> : <span className="break-words">{value}</span>}
    </dd>
  </div>
);

export default AdminContactSubmissions;
