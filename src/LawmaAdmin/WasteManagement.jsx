import React, { useState, useEffect, useCallback, useMemo } from "react";
import Papa from "papaparse";
import Sidebar from "../components/LawmaAdmin/Sidebar";
import Topbar from "../components/LawmaAdmin/Topbar";
import { SearchIcon, ChevronLeftIcon, ChevronRightIcon } from "../components/icons";
import api from "../api/apiConfig";

// Format date helper (e.g., 21-01-25)
const formatDate = (rawDate) => {
  if (!rawDate) return "-";
  try {
    const d = new Date(rawDate);
    if (isNaN(d.getTime())) return String(rawDate);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = String(d.getFullYear()).slice(-2);
    return `${day}-${month}-${year}`;
  } catch {
    return String(rawDate);
  }
};

// Format currency helper
const formatCurrency = (amount) => {
  const num = parseFloat(amount);
  if (isNaN(num)) return "₦0.00";
  return (
    "₦" +
    num.toLocaleString("en-NG", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })
  );
};

// Map backend pickup item to table row structure
const mapApiPickup = (item, index, page = 1, limit = 10) => {
  const id = item.id || item._id || item.pickupId || item.wasteId || index + 1;
  const wasteId =
    item.wasteId ||
    item.pickupId ||
    item.trackingId ||
    item.code ||
    (typeof item.id === "string" && item.id.length > 8
      ? `#${item.id.slice(-8).toUpperCase()}`
      : `#WM-${item.id || index + 1}`);

  const rawDate =
    item.date ||
    item.pickupDate ||
    item.scheduledDate ||
    item.createdAt ||
    item.updatedAt;

  const address =
    item.address ||
    (typeof item.user?.address === "string" ? item.user.address : null) ||
    item.location ||
    item.household?.address ||
    item.lga ||
    "-";

  const representative =
    item.representative ||
    item.assignedTo?.name ||
    (item.assignedTo
      ? `${item.assignedTo.firstName || ""} ${item.assignedTo.lastName || ""}`.trim()
      : null) ||
    item.pspName ||
    item.psp?.name ||
    item.psp?.company_name ||
    item.driver?.name ||
    item.agent?.name ||
    "-";

  const status = item.status || "pending";
  const amount = parseFloat(item.amount || item.cost || item.fee || 0);

  return {
    id,
    sn: (page - 1) * limit + (index + 1),
    wasteId,
    date: formatDate(rawDate),
    rawDate,
    address,
    representative,
    status,
    amount,
    raw: item,
  };
};

const WasteManagement = () => {
  const [wasteData, setWasteData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Search state
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Pagination state: page & limit
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Status & modal filters
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filters, setFilters] = useState({
    status: "",
    representative: "",
    address: "",
  });

  // Dynamic server stats
  const [serverStats, setServerStats] = useState({
    pickedUp: null,
    pending: null,
    amount: null,
  });

  // Debounce search term by 400ms
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1);
    }, 400);

    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Fetch pickups from: GET /api/v1/lawma/waste-management/pickups
  const fetchPickups = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = {
        page: currentPage,
        limit,
      };

      if (debouncedSearch && debouncedSearch.trim()) {
        params.search = debouncedSearch.trim();
      }

      if (filters.status && filters.status.trim()) {
        params.status = filters.status.trim();
      }

      const res = await api.get("/lawma/waste-management/pickups", { params });

      if (res && res.data) {
        const payload = res.data.data ?? res.data ?? {};

        // Extract list of pickups
        const rawList =
          Array.isArray(payload?.items) ? payload.items
          : Array.isArray(payload?.pickups) ? payload.pickups
          : Array.isArray(payload?.records) ? payload.records
          : Array.isArray(payload?.data) ? payload.data
          : Array.isArray(payload) ? payload
          : [];

        const mappedList = rawList.map((item, idx) =>
          mapApiPickup(item, idx, currentPage, limit)
        );

        setWasteData(mappedList);

        // Extract pagination metadata
        const paging =
          payload?.paging || payload?.pagination || payload?.meta || {};
        const total =
          paging.total ??
          paging.totalCount ??
          payload?.total ??
          payload?.totalCount ??
          rawList.length;

        const pages =
          paging.pages ??
          paging.totalPages ??
          payload?.pages ??
          payload?.totalPages ??
          Math.max(1, Math.ceil(total / limit));

        setTotalItems(Number(total) || 0);
        setTotalPages(Number(pages) || 1);

        // Extract server summary metrics if available
        if (payload?.summary || payload?.stats || payload?.metrics) {
          const s = payload.summary || payload.stats || payload.metrics;
          setServerStats({
            pickedUp: s.pickedUp ?? s.completed ?? s.totalCompleted,
            pending: s.pending ?? s.totalPending,
            amount: s.amount ?? s.amountGenerated ?? s.totalAmount ?? s.revenue,
          });
        }
      }
    } catch (err) {
      console.error("Failed to load waste pickups:", err);
      setError(
        err?.response?.data?.message ||
          "Could not load waste pickups from server. Please check your connection."
      );
      setWasteData([]);
    } finally {
      setLoading(false);
    }
  }, [currentPage, limit, debouncedSearch, filters.status]);

  useEffect(() => {
    fetchPickups();
  }, [fetchPickups]);

  // Client-side additional filters (for representative & address from modal)
  const filteredData = useMemo(() => {
    let result = wasteData;

    if (filters.representative && filters.representative.trim()) {
      const q = filters.representative.toLowerCase().trim();
      result = result.filter(
        (item) =>
          item.representative &&
          item.representative.toLowerCase().includes(q)
      );
    }

    if (filters.address && filters.address.trim()) {
      const q = filters.address.toLowerCase().trim();
      result = result.filter(
        (item) => item.address && item.address.toLowerCase().includes(q)
      );
    }

    return result;
  }, [wasteData, filters.representative, filters.address]);

  const handleStatusFilterChange = (statusValue) => {
    setFilters((prev) => ({ ...prev, status: statusValue }));
    setCurrentPage(1);
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setFilters({
      status: "",
      representative: "",
      address: "",
    });
    setCurrentPage(1);
  };

  const handleExport = () => {
    if (!filteredData || filteredData.length === 0) {
      alert("No data available to export.");
      return;
    }
    const csvData = filteredData.map((row, index) => ({
      "S/N": row.sn || index + 1,
      "Waste ID": row.wasteId,
      Date: row.date,
      Address: row.address,
      Representative: row.representative || "-",
      Status: row.status,
    }));

    const csv = Papa.unparse(csvData, { header: true });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `waste_pickups_${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // --- SVG Icons ---
  const TrashIcon = () => (
    <div className="bg-green-800 p-2 rounded-full text-white">
      <svg
        width="21"
        height="21"
        viewBox="0 0 21 21"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M2.85547 5.85547H4.52214H17.8555"
          stroke="white"
          strokeWidth="1.66667"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16.1901 5.85677V17.5234C16.1901 17.9655 16.0145 18.3894 15.7019 18.7019C15.3894 19.0145 14.9655 19.1901 14.5234 19.1901H6.1901C5.74808 19.1901 5.32415 19.0145 5.01159 18.7019C4.69903 18.3894 4.52344 17.9655 4.52344 17.5234V5.85677M7.02344 5.85677V4.1901C7.02344 3.74808 7.19903 3.32415 7.51159 3.01159C7.82415 2.69903 8.24808 2.52344 8.6901 2.52344H12.0234C12.4655 2.52344 12.8894 2.69903 13.2019 3.01159C13.5145 3.32415 13.6901 3.74808 13.6901 4.1901V5.85677"
          stroke="white"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );

  const TrashCanIcon = () => (
    <div className="bg-green-800 p-2 rounded-full text-white">
      <svg
        width="21"
        height="21"
        viewBox="0 0 21 21"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M2.85547 5.35547H4.52214H17.8555"
          stroke="white"
          strokeWidth="1.66667"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16.1901 5.35677V17.0234C16.1901 17.4655 16.0145 17.8894 15.7019 18.2019C15.3894 18.5145 14.9655 18.6901 14.5234 18.6901H6.1901C5.74808 18.6901 5.32415 18.5145 5.01159 18.2019C4.69903 17.8894 4.52344 17.4655 4.52344 17.0234V5.35677M7.02344 5.35677V3.6901C7.02344 3.24808 7.19903 2.82415 7.51159 2.51159C7.82415 2.19903 8.24808 2.02344 8.6901 2.02344H12.0234C12.4655 2.02344 12.8894 2.19903 13.2019 2.51159C13.5145 2.82415 13.6901 3.24808 13.6901 3.6901V5.35677"
          stroke="white"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8.68945 9.52344V14.5234"
          stroke="white"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12.0234 9.52344V14.5234"
          stroke="white"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );

  const WalletIcon = () => (
    <div className="bg-green-800 p-2 text-white rounded-full">
      <svg
        width="21"
        height="21"
        viewBox="0 0 21 21"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M15.3895 11.6478C15.0395 11.9894 14.8395 12.4811 14.8895 13.0061C14.9645 13.9061 15.7895 14.5644 16.6895 14.5644H18.2728V15.5561C18.2728 17.2811 16.8645 18.6895 15.1395 18.6895H5.57279C3.84779 18.6895 2.43945 17.2811 2.43945 15.5561V9.94779C2.43945 8.22279 3.84779 6.81445 5.57279 6.81445H15.1395C16.8645 6.81445 18.2728 8.22279 18.2728 9.94779V11.1478H16.5895C16.1228 11.1478 15.6978 11.3311 15.3895 11.6478Z"
          stroke="white"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M2.43945 10.6975V6.88926C2.43945 5.89759 3.04779 5.01422 3.97279 4.66422L10.5895 2.16422C11.6228 1.77255 12.7311 2.53924 12.7311 3.64758V6.81423"
          stroke="white"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M19.1551 11.9984V13.7151C19.1551 14.1735 18.7885 14.5484 18.3218 14.5651H16.6885C15.7885 14.5651 14.9635 13.9068 14.8885 13.0068C14.8385 12.4818 15.0385 11.9901 15.3885 11.6484C15.6968 11.3318 16.1218 11.1484 16.5885 11.1484H18.3218C18.7885 11.1651 19.1551 11.5401 19.1551 11.9984Z"
          stroke="white"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M6.18945 10.3555H12.0228"
          stroke="white"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );

  // Stats Card Component
  const Card = ({ icon, title, value, color }) => {
    const colorClasses = {
      green: "text-green-700",
    };
    const bgColor = "bg-white";

    return (
      <div
        className={`${bgColor} p-5 rounded-xl border border-zinc-200 flex flex-col items-start shadow-xs`}
      >
        <div className="p-3 mb-3 text-gray-600">{icon}</div>
        <h3 className="text-[17px] font-medium text-zinc-700 mb-1">{title}</h3>
        <p
          className={`text-2xl font-bold ${
            colorClasses[color] || "text-green-700"
          }`}
        >
          {value}
        </p>
      </div>
    );
  };

  // Search Bar Component
  const SearchBar = ({ value, onChange, onClear, placeholder }) => {
    return (
      <div className="relative w-full max-w-md">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <SearchIcon className="w-5 h-5 text-zinc-400" />
        </div>
        <input
          type="text"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="block w-full sm:w-80 pl-10 pr-9 py-2 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm text-zinc-700 placeholder-zinc-400 transition"
        />
        {value && (
          <button
            onClick={onClear}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-400 hover:text-zinc-600"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        )}
      </div>
    );
  };

  // Filter Modal Component
  const FilterModal = ({
    isOpen,
    onClose,
    filters,
    onFilterChange,
    onReset,
    onApply,
  }) => {
    if (!isOpen) return null;

    const statusOptions = [
      { label: "All Status", value: "" },
      { label: "Pending", value: "pending" },
      { label: "Scheduled Pickup", value: "schedule-pickup" },
      { label: "Assigned", value: "assigned" },
      { label: "Delivered", value: "delivered" },
      { label: "Completed", value: "completed" },
      { label: "Cancelled", value: "cancelled" },
    ];

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="bg-white w-full max-w-md p-6 rounded-xl border border-zinc-200 shadow-xl">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-zinc-800">
              Filter Waste Pickups
            </h2>
            <button
              onClick={onClose}
              className="text-zinc-400 hover:text-zinc-600 p-1"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Status
              </label>
              <select
                value={filters.status}
                onChange={(e) => onFilterChange("status", e.target.value)}
                className="w-full p-2.5 border border-zinc-300 rounded-lg text-sm text-zinc-700 focus:outline-none focus:ring-2 focus:ring-green-500 cursor-pointer"
              >
                {statusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Representative
              </label>
              <input
                type="text"
                value={filters.representative}
                onChange={(e) =>
                  onFilterChange("representative", e.target.value)
                }
                placeholder="Filter by representative..."
                className="w-full p-2.5 border border-zinc-300 rounded-lg text-sm text-zinc-700 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Address
              </label>
              <input
                type="text"
                value={filters.address}
                onChange={(e) => onFilterChange("address", e.target.value)}
                placeholder="Filter by address..."
                className="w-full p-2.5 border border-zinc-300 rounded-lg text-sm text-zinc-700 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => {
                onReset();
                onClose();
              }}
              className="px-4 py-2 text-sm font-medium text-zinc-700 border border-zinc-300 rounded-lg hover:bg-zinc-100 transition"
            >
              Reset
            </button>
            <button
              onClick={() => {
                onApply();
                onClose();
              }}
              className="px-4 py-2 text-sm font-medium text-white bg-green-700 rounded-lg hover:bg-green-800 transition"
            >
              Apply Filter
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Status Badge Component matching API status values
  const StatusBadge = ({ status }) => {
    const norm = String(status || "").toLowerCase().trim();
    let badgeClass = "bg-zinc-100 text-zinc-700 border-zinc-300";
    let label = status || "Pending";

    if (norm === "completed" || norm === "picked up" || norm === "picked-up") {
      badgeClass = "bg-green-100 text-green-800 border-green-300";
      label = "Completed";
    } else if (norm === "delivered") {
      badgeClass = "bg-emerald-100 text-emerald-800 border-emerald-300";
      label = "Delivered";
    } else if (norm === "pending") {
      badgeClass = "bg-amber-100 text-amber-800 border-amber-300";
      label = "Pending";
    } else if (norm === "schedule-pickup" || norm === "scheduled") {
      badgeClass = "bg-blue-100 text-blue-800 border-blue-300";
      label = "Scheduled";
    } else if (norm === "assigned") {
      badgeClass = "bg-purple-100 text-purple-800 border-purple-300";
      label = "Assigned";
    } else if (norm === "cancelled") {
      badgeClass = "bg-red-100 text-red-800 border-red-300";
      label = "Cancelled";
    }

    return (
      <span
        className={`inline-block px-3 py-1 text-xs font-medium rounded-full border ${badgeClass}`}
      >
        {label}
      </span>
    );
  };

  // Table Component
  const Table = ({ data, isLoading, errorMsg, onRetry }) => {
    if (isLoading) {
      return (
        <div className="py-16 text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-green-700 mx-auto mb-3"></div>
          <p className="text-sm text-zinc-500">Loading waste pickups...</p>
        </div>
      );
    }

    if (errorMsg) {
      return (
        <div className="py-12 px-4 text-center">
          <div className="w-10 h-10 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto mb-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                clipRule="evenodd"
              />
            </svg>
          </div>
          <p className="text-sm font-medium text-zinc-800 mb-1">{errorMsg}</p>
          <p className="text-xs text-zinc-500 mb-4">
            Could not fetch pickups from server.
          </p>
          <button
            onClick={onRetry}
            className="px-4 py-2 bg-green-700 text-white text-xs font-medium rounded-lg hover:bg-green-800 transition"
          >
            Retry
          </button>
        </div>
      );
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full table-auto border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50/60">
              <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-600">
                S/N
              </th>
              <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Waste ID
              </th>
              <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Date
              </th>
              <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Address
              </th>
              <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Representative
              </th>
              <th className="px-4 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-zinc-600">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {data.length > 0 ? (
              data.map((row, index) => (
                <tr
                  key={row.id || index}
                  className="hover:bg-zinc-50/80 transition-colors"
                >
                  <td className="px-4 py-3 text-sm text-zinc-600">
                    {row.sn || (currentPage - 1) * limit + index + 1}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-zinc-800">
                    {row.wasteId}
                  </td>
                  <td className="px-4 py-3 text-sm text-zinc-600">
                    {row.date}
                  </td>
                  <td
                    className="px-4 py-3 text-sm text-zinc-600 max-w-xs truncate"
                    title={row.address}
                  >
                    {row.address}
                  </td>
                  <td className="px-4 py-3 text-sm text-zinc-600">
                    {row.representative || "-"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={row.status} />
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="6" className="px-4 py-12 text-center text-zinc-500">
                  <div className="max-w-xs mx-auto space-y-1">
                    <p className="font-semibold text-zinc-700">No records found</p>
                    <p className="text-xs text-zinc-400">
                      No pickups match your current search or filter criteria.
                    </p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  };

  // Status Filter Tabs
  const statusTabs = [
    { label: "All Pickups", value: "" },
    { label: "Pending", value: "pending" },
    { label: "Scheduled", value: "schedule-pickup" },
    { label: "Assigned", value: "assigned" },
    { label: "Delivered", value: "delivered" },
    { label: "Completed", value: "completed" },
    { label: "Cancelled", value: "cancelled" },
  ];

  return (
    <div className="flex min-h-screen bg-zinc-50">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar />
        <main className="bg-zinc-100 min-h-screen w-full p-4 sm:p-6 lg:p-8">
          <div className="mx-auto">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <Card
                icon={<TrashIcon />}
                title="Waste Picked up"
                value={
                  loading && wasteData.length === 0
                    ? "..."
                    : (
                        serverStats.pickedUp ??
                        wasteData.filter((d) =>
                          ["completed", "delivered"].includes(
                            String(d.status).toLowerCase()
                          )
                        ).length
                      ).toLocaleString()
                }
              />
              <Card
                icon={<TrashCanIcon />}
                title="Pending waste pickups"
                value={
                  loading && wasteData.length === 0
                    ? "..."
                    : (
                        serverStats.pending ??
                        wasteData.filter(
                          (d) => String(d.status).toLowerCase() === "pending"
                        ).length
                      ).toLocaleString()
                }
              />
              <Card
                icon={<WalletIcon />}
                title="Amount generated"
                value={
                  loading && wasteData.length === 0
                    ? "..."
                    : serverStats.amount !== null && serverStats.amount !== undefined
                    ? formatCurrency(serverStats.amount)
                    : formatCurrency(
                        wasteData.reduce(
                          (acc, curr) => acc + (curr.amount || 0),
                          0
                        )
                      )
                }
              />
            </div>

            {/* Quick Status Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-4 scrollbar-none">
              {statusTabs.map((tab) => (
                <button
                  key={tab.value}
                  onClick={() => handleStatusFilterChange(tab.value)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    filters.status === tab.value
                      ? "bg-green-700 text-white shadow-xs"
                      : "bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search & Actions */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <SearchBar
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onClear={() => setSearchTerm("")}
                placeholder="Search by ID, address, representative..."
              />
              <div className="flex gap-2">
                <button
                  onClick={() => setIsFilterOpen(true)}
                  className={`px-4 py-2 border rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    filters.status || filters.representative || filters.address
                      ? "bg-green-50 border-green-600 text-green-700"
                      : "border-zinc-300 text-zinc-700 bg-white hover:bg-zinc-100"
                  }`}
                >
                  Filter
                  {(filters.status ||
                    filters.representative ||
                    filters.address) && (
                    <span className="ml-1.5 inline-block w-2 h-2 rounded-full bg-green-600"></span>
                  )}
                </button>
                <button
                  onClick={handleExport}
                  className="px-4 py-2 border border-zinc-300 rounded-lg text-sm font-medium text-zinc-700 bg-white hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  Export
                </button>
              </div>
            </div>

            {/* Table */}
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-xs">
              <Table
                data={filteredData}
                isLoading={loading}
                errorMsg={error}
                onRetry={fetchPickups}
              />
            </div>

            {/* Pagination Controls */}
            {totalItems > 0 && (
              <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-5 px-1">
                <div className="text-xs sm:text-sm text-zinc-500">
                  Showing{" "}
                  <span className="font-semibold text-zinc-800">
                    {(currentPage - 1) * limit + 1}
                  </span>{" "}
                  to{" "}
                  <span className="font-semibold text-zinc-800">
                    {Math.min(currentPage * limit, totalItems)}
                  </span>{" "}
                  of{" "}
                  <span className="font-semibold text-zinc-800">
                    {totalItems}
                  </span>{" "}
                  pickups
                </div>

                <div className="flex items-center gap-2">
                  {/* Page size limit */}
                  <div className="flex items-center gap-1.5 mr-2">
                    <span className="text-xs text-zinc-500">Rows:</span>
                    <select
                      value={limit}
                      onChange={(e) => {
                        setLimit(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="text-xs bg-white border border-zinc-300 rounded-lg px-2.5 py-1.5 text-zinc-700 focus:outline-none focus:ring-2 focus:ring-green-500 cursor-pointer"
                    >
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                    </select>
                  </div>

                  {/* Previous page */}
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1 || loading}
                    className={`p-2 border border-zinc-300 rounded-lg text-zinc-700 bg-white hover:bg-zinc-50 transition-colors ${
                      currentPage === 1 || loading
                        ? "opacity-40 cursor-not-allowed"
                        : "cursor-pointer"
                    }`}
                    title="Previous Page"
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </button>

                  {/* Page numbers */}
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(
                      (p) =>
                        p === 1 ||
                        p === totalPages ||
                        Math.abs(p - currentPage) <= 1
                    )
                    .map((p, idx, arr) => (
                      <React.Fragment key={p}>
                        {idx > 0 && arr[idx - 1] !== p - 1 && (
                          <span className="px-1 text-zinc-400 text-xs">...</span>
                        )}
                        <button
                          onClick={() => setCurrentPage(p)}
                          className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            currentPage === p
                              ? "bg-green-700 text-white shadow-xs"
                              : "bg-white text-zinc-700 border border-zinc-300 hover:bg-zinc-50"
                          }`}
                        >
                          {p}
                        </button>
                      </React.Fragment>
                    ))}

                  {/* Next page */}
                  <button
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    disabled={currentPage === totalPages || loading}
                    className={`p-2 border border-zinc-300 rounded-lg text-zinc-700 bg-white hover:bg-zinc-50 transition-colors ${
                      currentPage === totalPages || loading
                        ? "opacity-40 cursor-not-allowed"
                        : "cursor-pointer"
                    }`}
                    title="Next Page"
                  >
                    <ChevronRightIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Filter Modal */}
            {isFilterOpen && (
              <FilterModal
                isOpen={isFilterOpen}
                onClose={() => setIsFilterOpen(false)}
                filters={filters}
                onFilterChange={handleFilterChange}
                onReset={resetFilters}
                onApply={() => {
                  setCurrentPage(1);
                  fetchPickups();
                }}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default WasteManagement;
