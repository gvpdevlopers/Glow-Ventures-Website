import EmployeeAccountManager from "../../components/employee/EmployeeAccountManager";

// Managers use the same account sheet as the team, with delete and export added.
export default function AdminRedditAccounts() { return <EmployeeAccountManager platform="reddit" />; }
