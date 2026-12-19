import CopyTextButton from "../../components/employee/CopyTextButton";
import StatusSelect from "../../components/StatusSelect";
import { BHW_ENABLED, isVisiblePlatform } from "../../config/platforms";
// src/pages/employee/Keywords.jsx
import { useEffect, useState } from "react";
import API from "../../services/api";

const KEYWORD_API = "/keywords";

export default function Keywords() {
  const [keywords, setKeywords] = useState([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  /* ======================
     FETCH KEYWORDS (READ ONLY)
  ====================== */
  const fetchKeywords = async () => {
    try {
      setLoading(true);
      setError("");

      const res = await API.get(KEYWORD_API);
      setKeywords((res.data || []).filter((item) => isVisiblePlatform(item.platform)));
    } catch (err) {
      console.error(err);
      setError("Failed to load keywords.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKeywords();
  }, []);

  /* ======================
     FILTER
  ====================== */
  const filteredKeywords =
    keywords.filter((k) => (filter === "all" || k.platform === filter) && String(k.keyword || "").toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="space-y-6">
      {/* TITLE */}
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
        Keywords
      </h2>

      {/* FILTER */}
      <div className="flex items-center gap-3">
        <span className="text-gray-900 dark:text-white">Filter:</span>

        <StatusSelect
          aria-label="Platform filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="
            px-3 py-2 rounded
            bg-white text-gray-900 border border-gray-300
            dark:bg-gray-900 dark:text-gray-200 dark:border-gray-600
            focus:outline-none focus:ring-2 focus:ring-blue-500
          "
        >
          <option value="all">All</option>
          <option value="instagram">Instagram</option>
          <option value="reddit">Reddit</option>
          <option value="quora">Quora</option>
          {BHW_ENABLED && <option value="bhw">BHW</option>}
        </StatusSelect>
      </div>

      <input aria-label="Search keywords" placeholder="Search keywords..." value={search} onChange={(event) => setSearch(event.target.value)} className="w-full md:w-1/2" />
      {/* LIST */}
      <div className="bg-white dark:bg-gray-800 p-5 rounded shadow">
        <h3 className="font-semibold text-gray-900 dark:text-white mb-3">
          All Keywords
        </h3>

        {loading ? (
          <p className="text-gray-500 dark:text-gray-400">Loading keywords…</p>
        ) : error ? (
          <p className="text-red-600 dark:text-red-400" role="alert">{error} <button type="button" onClick={fetchKeywords} className="underline">Retry</button></p>
        ) : filteredKeywords.length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400">
            No keywords available.
          </p>
        ) : (
          <ul className="space-y-2">
            {filteredKeywords.map((item) => (
              <li
                key={item._id}
                className="
                  flex justify-between items-center
                  px-4 py-2 rounded
                  bg-gray-100 text-gray-900
                  dark:bg-gray-900 dark:text-gray-100
                "
              >
                <span className="employee-list-text">{item.keyword}</span>
                <div className="employee-list-actions"><span className="text-xs uppercase opacity-70">{item.platform}</span><CopyTextButton value={item.keyword || ""} label="keyword" /></div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
