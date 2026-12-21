import CustomSelect from "./CustomSelect";

export default function PinEmployeeSelect({ assignment, disabled = false }) {
  const { data: employees, loading, error, reload, employeeId, setEmployeeId } = assignment;
  return <div className="mb-4 space-y-2">
    <CustomSelect label="Employee responsible for collection" value={employeeId} onChange={setEmployeeId}
      disabled={disabled || loading || Boolean(error) || !employees.length}
      placeholder={loading ? "Loading employees..." : employees.length ? "Select an employee" : "No active employees"}
      options={employees.map((employee) => ({ value: String(employee._id), label: `${employee.name || employee.username} (@${employee.username})` }))} />
    {loading && <p role="status" className="text-xs text-zinc-500">Loading employees...</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error} <button type="button" onClick={() => reload()} className="underline" disabled={disabled}>Retry</button></p>}
    {!loading && !error && !employees.length && <p role="status" className="text-xs text-amber-700">Create or activate an employee account before generating a PIN.</p>}
    <p className="text-xs leading-5 text-zinc-500">The employee sees this PIN and shares it after collecting. Only the client can verify it.</p>
  </div>;
}
