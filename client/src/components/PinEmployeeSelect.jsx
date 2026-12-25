import CustomSelect from "./CustomSelect";

export default function PinEmployeeSelect({ assignment, disabled = false, compact = false }) {
  const { data: employees, loading, error, reload, employeeId, setEmployeeId } = assignment;
  return <div className={compact ? "space-y-1.5" : "mb-4 space-y-2"}>
    <CustomSelect compact={compact} label={compact ? undefined : "Employee responsible for collection"} aria-label={compact ? "Employee collecting payments" : undefined} value={employeeId} onChange={setEmployeeId}
      disabled={disabled || loading || Boolean(error) || !employees.length}
      placeholder={loading ? "Loading employees..." : employees.length ? (compact ? "Collecting employee" : "Select an employee") : "No active employees"}
      options={employees.map((employee) => ({ value: String(employee._id), label: `${employee.name || employee.username} (@${employee.username})` }))} />
    {loading && <p role="status" className="text-xs text-zinc-500">Loading employees...</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error} <button type="button" onClick={() => reload()} className="underline" disabled={disabled}>Retry</button></p>}
    {!loading && !error && !employees.length && <p role="status" className="text-xs text-amber-700">Create or activate an employee account before generating a PIN.</p>}
    {compact && !loading && !error && employees.length > 0 && !employeeId && <p className="text-xs text-amber-700">Choose who is collecting to turn on Generate PIN.</p>}
    {!compact && <p className="text-xs leading-5 text-zinc-500">The employee sees this PIN and shares it after collecting. Only the client can verify it.</p>}
  </div>;
}
