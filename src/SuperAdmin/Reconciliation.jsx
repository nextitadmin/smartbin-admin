import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import jsPDF from "jspdf";
import Sidebar from "../components/SuperAdmin/Sidebar";
import Topbar from "../components/SuperAdmin/Topbar";
import api from "../api/apiConfig";

// --- Helper Functions ---

// Convert number to words in Nigerian Naira
const numberToWordsNaira = (num) => {
  if (num === null || num === undefined) return "";
  if (num === 0) return "Zero Naira Only";

  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
  const teens = ["Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const thousands = ["", "Thousand", "Million", "Billion"];

  const toWords = (n) => {
    if (n === 0) return "";
    if (n < 10) return ones[n] + " ";
    if (n < 20) return teens[n - 10] + " ";
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + ones[n % 10] : "") + " ";
    if (n < 1000) return ones[Math.floor(n / 100)] + " Hundred" + (n % 100 !== 0 ? " " + toWords(n % 100) : "") + " ";
    return "";
  };

  let i = 0;
  let word = "";
  let number = Math.floor(Math.abs(num));
  while (number > 0) {
    if (number % 1000 !== 0) {
      word = toWords(number % 1000) + thousands[i] + (i > 0 ? " " : "") + word;
    }
    number = Math.floor(number / 1000);
    i++;
  }

  return word.trim() + " Naira Only";
};

// Format currency
const formatCurrency = (amount) => {
  const num = parseFloat(amount);
  if (isNaN(num)) return "₦0.00";
  return (
    "₦" +
    num.toLocaleString("en-NG", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
};

// Safe metric extractors (handles primitive numbers, numeric strings, or backend objects like { count: 12, totalAmount: 450000 })
const extractMetricCount = (val) => {
  if (val === null || val === undefined) return undefined;
  if (typeof val === "number") return Number.isFinite(val) ? val : undefined;
  if (typeof val === "string") {
    const cleaned = val.replace(/[^0-9-]+/g, "");
    const n = parseInt(cleaned, 10);
    return Number.isFinite(n) ? n : undefined;
  }
  if (typeof val === "object") {
    const c = val.count ?? val.totalCount ?? val.total ?? val.value;
    if (c !== undefined && c !== null) {
      return extractMetricCount(c);
    }
  }
  return undefined;
};

const extractMetricAmount = (val) => {
  if (val === null || val === undefined) return undefined;
  if (typeof val === "number") return Number.isFinite(val) ? val : undefined;
  if (typeof val === "string") {
    const cleaned = val.replace(/[^0-9.-]+/g, "");
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? n : undefined;
  }
  if (typeof val === "object") {
    const a = val.totalAmount ?? val.amount ?? val.total ?? val.value;
    if (a !== undefined && a !== null) {
      return extractMetricAmount(a);
    }
  }
  return undefined;
};

// Date timeframe evaluator
const matchesTimeframe = (dateStr, timeframe) => {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return false;

  const now = new Date();
  const dYear = d.getFullYear();
  const dMonth = d.getMonth();
  const dDate = d.getDate();

  const nowYear = now.getFullYear();
  const nowMonth = now.getMonth();
  const nowDate = now.getDate();

  const normalized = (timeframe || "").toLowerCase().replace(/[\s_-]/g, "");

  if (normalized === "today") {
    return dYear === nowYear && dMonth === nowMonth && dDate === nowDate;
  }
  if (normalized === "thismonth") {
    return dYear === nowYear && dMonth === nowMonth;
  }
  if (normalized === "thisyear") {
    return dYear === nowYear;
  }
  if (normalized === "mtd" || normalized.includes("monthtodate")) {
    const startOfMonth = new Date(nowYear, nowMonth, 1, 0, 0, 0, 0);
    return d >= startOfMonth && d <= now;
  }
  if (normalized === "ytd" || normalized.includes("yeartodate")) {
    const startOfYear = new Date(nowYear, 0, 1, 0, 0, 0, 0);
    return d >= startOfYear && d <= now;
  }
  if (normalized === "all") {
    return true;
  }
  return true;
};

// --- Raw SVG Icons ---
const SearchIcon = ({ className = "w-5 h-5" }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <circle cx="11" cy="11" r="8" strokeLinecap="round" strokeLinejoin="round" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ChevronDownIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <polyline points="6 9 12 15 18 9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ChevronLeftIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <polyline points="15 18 9 12 15 6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ChevronRightIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <polyline points="9 18 15 12 9 6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ChevronUpDownIcon = ({ className = "" }) => (
  <svg className={`w-3.5 h-3.5 inline-block shrink-0 ${className}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <polyline points="7 15 12 20 17 15" strokeLinecap="round" strokeLinejoin="round" />
    <polyline points="7 9 12 4 17 9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ArrowUpIcon = ({ className = "" }) => (
  <svg className={`w-3.5 h-3.5 inline-block shrink-0 ${className}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <polyline points="18 15 12 9 6 15" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ArrowDownIcon = ({ className = "" }) => (
  <svg className={`w-3.5 h-3.5 inline-block shrink-0 ${className}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <polyline points="6 9 12 15 18 9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const DownloadIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
  </svg>
);

const ExcelIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M14 2H6C4.9 2 4 2.9 4 4v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm-1 9h-2V9h2v2zm0 4h-2v-2h2v2zm0 4h-2v-2h2v2zm4-4h-2v-2h2v2zm0 4h-2v-2h2v2zm-8-8H7V9h2v2zm0 4H7v-2h2v2zm0 4H7v-2h2v2zm5-11V3.5L18.5 8H14z" />
  </svg>
);

const PdfIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9.5 8.5h-2v2h2c.55 0 1-.45 1-1s-.45-1-1-1zm6 3h-1.5v-1h1.5c.28 0 .5-.22.5-.5s-.22-.5-.5-.5h-1.5v-2h2c.28 0 .5-.22.5-.5s-.22-.5-.5-.5H13c-.55 0-1 .45-1 1v5c0 .55.45 1 1 1h2.5c.55 0 1-.45 1-1s-.45-1-1-1zm-6-5H8c-.55 0-1 .45-1 1v5c0 .55.45 1 1 1s1-.45 1-1v-1.5h1.5c1.38 0 2.5-1.12 2.5-2.5s-1.12-2.5-2.5-2.5z" />
  </svg>
);

const CloseIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const ClockIcon = ({ className = "w-3.5 h-3.5" }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

// --- Helper Functions ---
const getTodayDateStr = () => {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

// --- API Record Mappers ---
const mapApiBill = (item, index) => {
  const billId = item.billId || item.billNumber || item.id || item._id || `#OD${12589048 + index}`;
  const name =
    item.name ||
    item.customerName ||
    item.payerName ||
    (item.user ? `${item.user.firstName || ""} ${item.user.lastName || ""}`.trim() : null) ||
    item.customer ||
    "Customer";
  const payerId = item.payerId || item.payId || item.user?.payerId || item.customerId || "N-146567";
  const service = item.service || item.serviceType || item.description || item.type || "Waste Bin Disposal";
  const amount = parseFloat(item.amount ?? item.totalAmount ?? 0);
  const date = item.date || item.createdAt || item.billDate || getTodayDateStr();
  const dueDate = item.dueDate || item.due_date || "";
  const status = item.status || "Pending";
  const phoneNumber = item.phoneNumber || item.phone || item.user?.phone || item.user?.phoneNumber || "08012345678";
  const address = item.address || item.user?.address || "Lagos, Nigeria";
  const paymentItems = Array.isArray(item.paymentItems) && item.paymentItems.length > 0
    ? item.paymentItems
    : [{ description: service, amount }];

  return {
    id: item.id || item._id || index + 1,
    sn: item.sn ?? index + 1,
    billId,
    name,
    payerId,
    service,
    amount,
    date,
    dueDate,
    status,
    actionType: item.actionType || (status === "Pending" ? "pay" : "view"),
    phoneNumber,
    address,
    paymentItems,
  };
};

const mapApiPayment = (item, index) => ({
  id: item.id || item._id || index + 1,
  sn: item.sn ?? index + 1,
  paymentId: item.paymentId || item.transactionRef || item.ref || `PMT-2026-${4400 + index}`,
  name: item.name || item.customerName || item.payerName || item.customer || "Customer",
  payerId: item.payerId || item.payId || "PAY-10023",
  service: item.service || item.serviceType || item.description || "Waste Management Bill",
  amount: parseFloat(item.amount ?? item.totalAmount ?? 0),
  date: item.date || item.createdAt || item.paymentDate || getTodayDateStr(),
  revenueSource: item.revenueSource || "Online Portal",
  paymentMethod: item.paymentMethod || "Bank Transfer",
  status: item.status || "Successful",
  phoneNumber: item.phoneNumber || item.phone || "08012345678",
  address: item.address || "Lagos, Nigeria",
  transactionRef: item.transactionRef || `TXN-20260901-00${index + 1}`,
  paymentItems: Array.isArray(item.paymentItems) && item.paymentItems.length > 0
    ? item.paymentItems
    : [{ description: item.service || "Payment Service", amount: parseFloat(item.amount ?? 0) }],
});

// --- Dropdown Card Filter Options ---
const CARD_FILTER_OPTIONS = [
  { label: "This month", value: "thismonth" },
  { label: "Today", value: "today" },
  { label: "This year", value: "thisyear" },
];

// --- Table Time Filters (under Export button) ---
const TABLE_TIME_FILTERS = [
  { label: "Today", value: "today" },
  { label: "This month", value: "thismonth" },
  { label: "This Year", value: "thisyear" },
  { label: "MTD", value: "mtd" },
  { label: "YTD", value: "ytd" },
];

export default function Reconciliation() {
  const navigate = useNavigate();

  // Tab State
  const [activeTab, setActiveTab] = useState("Pending bills");

  // Raw Data State
  const [billsData, setBillsData] = useState([]);
  const [paymentsData, setPaymentsData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [serverMetrics, setServerMetrics] = useState(null);

  // Individual Card Filter States (Dropdown at top-right of each card)
  const [unpaidBillsFilter, setUnpaidBillsFilter] = useState("thismonth");
  const [unpaidAmountFilter, setUnpaidAmountFilter] = useState("thismonth");
  const [paymentMadeFilter, setPaymentMadeFilter] = useState("thismonth");

  // Search Bar State & Debounce
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Table Time Filter State (Under Export data button)
  const [activeTimeFilter, setActiveTimeFilter] = useState("mtd");

  // Export Menu State
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const exportMenuRef = useRef(null);

  // Sorting & Pagination State
  const [sortConfig, setSortConfig] = useState({ key: "date", direction: "desc" });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [serverTotalPages, setServerTotalPages] = useState(null);
  const [serverTotal, setServerTotal] = useState(null);

  // Toast / Notification
  const [toast, setToast] = useState({ show: false, message: "", type: "info" });

  const showToast = useCallback((message, type = "info") => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast({ show: false, message: "", type: "info" });
    }, 3500);
  }, []);

  // Close export dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target)) {
        setIsExportOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounce search term
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Fetch reconciliation summary & data from backend: GET /api/v1/lawma/reconciliation/summary & GET /api/v1/lawma/reconciliation/pending-bills
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const currentYear = new Date().getFullYear();
      const params = {
        filter: activeTimeFilter,
        year: currentYear,
        page: currentPage,
        limit: pageSize,
      };
      if (debouncedSearch && debouncedSearch.trim()) {
        params.search = debouncedSearch.trim();
      }

      // 1. Fetch Summary for Card Metrics
      const summaryPromise = api.get("/lawma/reconciliation/summary", { params }).catch((err) => {
        console.warn("Could not load reconciliation summary:", err);
        return null;
      });

      // 2. Fetch Pending Bills when on "Pending bills" tab: GET /api/v1/lawma/reconciliation/pending-bills
      const pendingBillsPromise = activeTab === "Pending bills"
        ? api.get("/lawma/reconciliation/pending-bills", { params }).catch((err) => {
            console.warn("Could not load pending bills:", err);
            return null;
          })
        : Promise.resolve(null);

      const [summaryRes, pendingBillsRes] = await Promise.all([summaryPromise, pendingBillsPromise]);

      // Handle Summary Data (Card Metrics)
      if (summaryRes?.data) {
        const payload = summaryRes.data.data ?? summaryRes.data ?? {};
        const unpaidBillsObj = typeof payload?.unpaidBills === "object" && payload?.unpaidBills !== null ? payload.unpaidBills : null;
        const unpaidBillsRaw = payload?.unpaidBills;
        const unpaidBillsSummary = payload?.summary?.unpaidBills;
        const revenueObj = typeof payload?.revenue === "object" && payload?.revenue !== null ? payload.revenue : null;

        const countCandidate =
          payload?.unpaidBillsCount ??
          unpaidBillsObj?.count ??
          unpaidBillsObj?.totalCount ??
          unpaidBillsObj?.total ??
          unpaidBillsObj?.value ??
          (typeof unpaidBillsRaw === "number" || typeof unpaidBillsRaw === "string" ? unpaidBillsRaw : undefined) ??
          payload?.totalUnpaidBills ??
          payload?.pendingBillsCount ??
          payload?.summary?.unpaidBillsCount ??
          payload?.summary?.unpaidBills?.count ??
          (typeof unpaidBillsSummary === "number" || typeof unpaidBillsSummary === "string" ? unpaidBillsSummary : undefined) ??
          payload?.operationalMetrics?.unpaidBillsCount;

        const amountCandidate =
          payload?.unpaidBillsAmount ??
          unpaidBillsObj?.totalAmount ??
          unpaidBillsObj?.amount ??
          payload?.amountOfUnpaidBills ??
          payload?.totalUnpaidAmount ??
          payload?.pendingAmount ??
          payload?.summary?.unpaidBillsAmount ??
          payload?.summary?.unpaidBills?.totalAmount ??
          payload?.summary?.unpaidBills?.amount ??
          payload?.summary?.amountOfUnpaidBills ??
          payload?.summary?.totalUnpaidAmount;

        const paymentMadeCandidate =
          payload?.paymentMade ??
          payload?.paymentMadeAmount ??
          payload?.totalPaymentMade ??
          payload?.totalPayments ??
          payload?.paidAmount ??
          revenueObj?.total ??
          revenueObj?.totalRevenue ??
          payload?.totals?.totalRevenue ??
          payload?.summary?.paymentMade ??
          payload?.summary?.paymentMadeAmount ??
          payload?.summary?.totalPaymentMade;

        const binPurchaseCandidate =
          payload?.binPurchase ??
          payload?.binPurchaseAmount ??
          revenueObj?.binPurchase ??
          payload?.smartBinRevenue ??
          payload?.summary?.binPurchase ??
          payload?.summary?.binPurchaseAmount ??
          payload?.summary?.smartBinRevenue;

        const wasteDisposalCandidate =
          payload?.wasteDisposal ??
          payload?.wasteDisposalAmount ??
          revenueObj?.wasteDisposal ??
          payload?.wasteRevenue ??
          payload?.summary?.wasteDisposal ??
          payload?.summary?.wasteDisposalAmount ??
          payload?.summary?.wasteRevenue;

        const extractedMetrics = {
          unpaidBillsCount: extractMetricCount(countCandidate),
          unpaidBillsAmount: extractMetricAmount(amountCandidate),
          paymentMade: extractMetricAmount(paymentMadeCandidate),
          binPurchase: extractMetricAmount(binPurchaseCandidate),
          wasteDisposal: extractMetricAmount(wasteDisposalCandidate),
        };

        if (Object.values(extractedMetrics).some((v) => v !== undefined)) {
          setServerMetrics(extractedMetrics);
        }

        // Extract Payments if present in payload
        const rawPayments =
          Array.isArray(payload?.payments) ? payload.payments
          : Array.isArray(payload?.paidBills) ? payload.paidBills
          : Array.isArray(payload?.transactions) ? payload.transactions
          : null;

        if (rawPayments && rawPayments.length > 0) {
          setPaymentsData(rawPayments.map(mapApiPayment));
        }

        // If not on pending bills tab and summary has bills data
        if (activeTab !== "Pending bills") {
          const rawBills =
            Array.isArray(payload?.items) ? payload.items
            : Array.isArray(payload?.bills) ? payload.bills
            : Array.isArray(payload?.pendingBills) ? payload.pendingBills
            : Array.isArray(payload?.records) ? payload.records
            : Array.isArray(payload?.data) ? payload.data
            : null;

          if (rawBills && rawBills.length > 0) {
            setBillsData(rawBills.map(mapApiBill));
          }
        }
      }

      // Handle Dedicated Pending Bills Response: GET /api/v1/lawma/reconciliation/pending-bills
      if (pendingBillsRes?.data) {
        const pbPayload = pendingBillsRes.data.data ?? pendingBillsRes.data ?? {};
        const rawBills =
          Array.isArray(pbPayload?.items) ? pbPayload.items
          : Array.isArray(pbPayload?.bills) ? pbPayload.bills
          : Array.isArray(pbPayload?.pendingBills) ? pbPayload.pendingBills
          : Array.isArray(pbPayload?.records) ? pbPayload.records
          : Array.isArray(pbPayload?.data) ? pbPayload.data
          : Array.isArray(pbPayload) ? pbPayload
          : null;

        if (rawBills) {
          setBillsData(rawBills.map(mapApiBill));
        }

        // Pagination metadata
        const paging = pbPayload?.paging || pbPayload?.pagination || pbPayload?.meta || {};
        const total =
          paging.total ??
          paging.totalCount ??
          pbPayload?.total ??
          pbPayload?.totalRecords ??
          pbPayload?.totalCount;

        if (total !== undefined && total !== null) {
          setServerTotal(Number(total));
          const pages =
            paging.pages ??
            paging.totalPages ??
            pbPayload?.totalPages ??
            Math.max(1, Math.ceil(total / pageSize));
          setServerTotalPages(pages);
        }
      } else if (activeTab === "Pending bills" && summaryRes?.data) {
        // Fallback: If pending-bills endpoint didn't return data, check if summary payload has bills
        const payload = summaryRes.data.data ?? summaryRes.data ?? {};
        const rawBills =
          Array.isArray(payload?.items) ? payload.items
          : Array.isArray(payload?.bills) ? payload.bills
          : Array.isArray(payload?.pendingBills) ? payload.pendingBills
          : Array.isArray(payload?.records) ? payload.records
          : Array.isArray(payload?.data) ? payload.data
          : null;

        if (rawBills && rawBills.length > 0) {
          setBillsData(rawBills.map(mapApiBill));
        }
      }
    } catch (err) {
      console.warn("Could not load reconciliation data from server:", err);
    } finally {
      setLoading(false);
    }
  }, [activeTimeFilter, debouncedSearch, currentPage, pageSize, activeTab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reset pagination on search or filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, activeTimeFilter, activeTab]);

  // --- Dynamic Card Metrics Computation ---
  // Card 1: Unpaid bills count
  const unpaidBillsCount = useMemo(() => {
    if (serverMetrics?.unpaidBillsCount !== undefined && serverMetrics?.unpaidBillsCount !== null) {
      return extractMetricCount(serverMetrics.unpaidBillsCount) ?? 0;
    }
    const matchingBills = billsData.filter((b) => matchesTimeframe(b.date, unpaidBillsFilter));
    return matchingBills.length;
  }, [unpaidBillsFilter, serverMetrics, billsData]);

  // Card 2: Amount of unpaid bills
  const unpaidBillsAmount = useMemo(() => {
    if (serverMetrics?.unpaidBillsAmount !== undefined && serverMetrics?.unpaidBillsAmount !== null) {
      return extractMetricAmount(serverMetrics.unpaidBillsAmount) ?? 0;
    }
    const matchingBills = billsData.filter((b) => matchesTimeframe(b.date, unpaidAmountFilter));
    return matchingBills.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  }, [unpaidAmountFilter, serverMetrics, billsData]);

  // Card 3: Payment made
  const paymentMadeAmount = useMemo(() => {
    if (serverMetrics?.paymentMade !== undefined && serverMetrics?.paymentMade !== null) {
      return extractMetricAmount(serverMetrics.paymentMade) ?? 0;
    }
    const matchingPayments = paymentsData.filter((p) => matchesTimeframe(p.date, paymentMadeFilter));
    return matchingPayments.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0);
  }, [paymentMadeFilter, serverMetrics, paymentsData]);

  // Card 3 Sub-metrics: Bin Purchase & Waste disposal
  const binPurchaseAmount = useMemo(() => {
    if (serverMetrics?.binPurchase !== undefined && serverMetrics?.binPurchase !== null) {
      const val = extractMetricAmount(serverMetrics.binPurchase) ?? 0;
      return formatCurrency(val);
    }
    return "₦0.00";
  }, [serverMetrics]);

  const wasteDisposalAmount = useMemo(() => {
    if (serverMetrics?.wasteDisposal !== undefined && serverMetrics?.wasteDisposal !== null) {
      const val = extractMetricAmount(serverMetrics.wasteDisposal) ?? 0;
      return formatCurrency(val);
    }
    return "₦0.00";
  }, [serverMetrics]);

  // --- Active Table Data Filtering & Sorting ---
  const currentRawData = useMemo(() => {
    return activeTab === "Pending bills" ? billsData : paymentsData;
  }, [activeTab, billsData, paymentsData]);

  const filteredData = useMemo(() => {
    let result = [...currentRawData];

    // 1. Time filter (under Export button)
    if (activeTimeFilter && activeTimeFilter !== "all") {
      result = result.filter((row) => matchesTimeframe(row.date, activeTimeFilter));
    }

    // 2. Search query filter
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      const cleanQ = q.replace(/[₦,.\s]/g, "");

      result = result.filter((row) => {
        const idMatch =
          (row.billId && row.billId.toLowerCase().includes(q)) ||
          (row.paymentId && row.paymentId.toLowerCase().includes(q));
        const nameMatch = row.name && row.name.toLowerCase().includes(q);
        const payerIdMatch =
          (row.payerId && row.payerId.toLowerCase().includes(q)) ||
          (row.payId && row.payId.toLowerCase().includes(q));
        const serviceMatch = row.service && row.service.toLowerCase().includes(q);

        const amountStr = String(row.amount || "").toLowerCase();
        const amountClean = amountStr.replace(/[₦,.\s]/g, "");
        const amountMatch =
          amountStr.includes(q) || (cleanQ.length > 0 && amountClean.includes(cleanQ));

        const statusMatch = row.status && row.status.toLowerCase().includes(q);
        const dateMatch = row.date && row.date.toLowerCase().includes(q);

        return (
          idMatch ||
          nameMatch ||
          payerIdMatch ||
          serviceMatch ||
          amountMatch ||
          statusMatch ||
          dateMatch
        );
      });
    }

    // 3. Sorting
    if (sortConfig.key) {
      result.sort((a, b) => {
        let aVal = a[sortConfig.key];
        let bVal = b[sortConfig.key];

        if (aVal === undefined || aVal === null) aVal = "";
        if (bVal === undefined || bVal === null) bVal = "";

        // Check if numeric
        const numA = parseFloat(aVal);
        const numB = parseFloat(bVal);
        let cmp = 0;
        if (!isNaN(numA) && !isNaN(numB) && isFinite(aVal) && isFinite(bVal)) {
          cmp = numA - numB;
        } else {
          cmp = String(aVal).localeCompare(String(bVal));
        }

        return sortConfig.direction === "asc" ? cmp : -cmp;
      });
    }

    return result;
  }, [currentRawData, activeTimeFilter, searchTerm, sortConfig]);

  // Pagination calculation
  const isServerPaginated = serverTotal !== null && serverTotal > billsData.length;
  const totalPages = serverTotalPages ?? Math.max(1, Math.ceil(filteredData.length / pageSize));
  const paginatedData = useMemo(() => {
    if (isServerPaginated) {
      return filteredData;
    }
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize, isServerPaginated]);

  // Handle column header sort
  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key === key) {
        return {
          key,
          direction: prev.direction === "asc" ? "desc" : "asc",
        };
      }
      return { key, direction: "asc" };
    });
  };

  // Handle action click: Navigate to BillsReceipt or PaymentReceipt
  const handleAction = (row) => {
    try {
      if (activeTab === "Pending bills") {
        const billData = {
          recipientName: row.name,
          transactionId: row.billId,
          paymentId: row.billId,
          transactionRef: row.billId,
          phoneNumber: row.phoneNumber || "08012345678",
          transactionDate: row.date || new Date().toLocaleString(),
          paymentItems: row.paymentItems || [
            {
              description: row.service,
              amount: parseFloat(row.amount) || 0,
            },
          ],
          currencySymbol: "₦",
          amountInWords: numberToWordsNaira(parseFloat(row.amount) || 0),
          address: row.address || "Lagos, Nigeria",
          paymentMethod: "Pending Payment",
          status: row.status || "Pending",
        };
        const idToStore = row.billId || row.id;
        localStorage.setItem("billId", idToStore);
        localStorage.setItem("paymentId", row.payerId || idToStore);
        localStorage.setItem("paymentData", JSON.stringify(billData));
        navigate(`/bills-receipt?billId=${encodeURIComponent(idToStore)}`, {
          state: { billId: idToStore, billData },
        });
      } else {
        const paymentData = {
          recipientName: row.name,
          transactionId: row.transactionRef || `TXN-${row.paymentId}`,
          paymentId: row.paymentId,
          transactionRef: row.transactionRef || row.paymentId,
          phoneNumber: row.phoneNumber || "08012345678",
          transactionDate: row.date || new Date().toLocaleString(),
          paymentItems: row.paymentItems || [
            {
              description: row.service,
              amount: parseFloat(row.amount) || 0,
            },
          ],
          currencySymbol: "₦",
          amountInWords: numberToWordsNaira(parseFloat(row.amount) || 0),
          address: row.address || "Lagos, Nigeria",
          paymentMethod: row.paymentMethod || "Bank Transfer",
          status: row.status || "Successful",
        };
        localStorage.setItem("paymentId", row.paymentId);
        localStorage.setItem("paymentData", JSON.stringify(paymentData));
        navigate("/payment-receipt");
      }
    } catch (err) {
      console.error("Navigation error:", err);
      showToast("Unable to open receipt details.", "error");
    }
  };

  // --- Export Data Handlers ---
  const handleExport = (format) => {
    setIsExportOpen(false);
    setIsExporting(true);

    try {
      const isBills = activeTab === "Pending bills";
      const timestamp = new Date().toISOString().split("T")[0];
      const filenameBase = `Reconciliation_${isBills ? "Pending_Bills" : "Payments"}_${timestamp}`;

      if (format === "excel") {
        // Build CSV data
        const headers = isBills
          ? ["S/N", "Bill ID", "Name", "Payer ID", "Service", "Amount (NGN)", "Date", "Due Date", "Status"]
          : ["S/N", "Payment ID", "Name", "Payer ID", "Service", "Amount (NGN)", "Date", "Payment Method", "Status"];

        const rows = filteredData.map((row, index) => {
          if (isBills) {
            return [
              index + 1,
              `"${row.billId || ""}"`,
              `"${row.name || ""}"`,
              `"${row.payerId || row.payId || ""}"`,
              `"${row.service || ""}"`,
              row.amount || 0,
              `"${row.date || ""}"`,
              `"${row.dueDate || ""}"`,
              `"${row.status || ""}"`,
            ];
          } else {
            return [
              index + 1,
              `"${row.paymentId || ""}"`,
              `"${row.name || ""}"`,
              `"${row.payerId || row.payId || ""}"`,
              `"${row.service || ""}"`,
              row.amount || 0,
              `"${row.date || ""}"`,
              `"${row.paymentMethod || ""}"`,
              `"${row.status || ""}"`,
            ];
          }
        });

        const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", `${filenameBase}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        showToast(`Exported ${filteredData.length} ${isBills ? "pending bills" : "payments"} to Excel successfully!`, "success");
      } else if (format === "pdf") {
        // Generate PDF using jsPDF
        const doc = new jsPDF({
          orientation: "landscape",
          unit: "mm",
          format: "a4",
        });

        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();

        // Brand Banner Header
        doc.setFillColor(21, 128, 61); // Green 700
        doc.rect(0, 0, pageWidth, 22, "F");

        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(14);
        doc.text("LASG UTILITY SERVICE MANAGEMENT", 14, 12);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text("OFFICIAL RECONCILIATION REPORT", pageWidth - 14, 12, { align: "right" });
        doc.setFontSize(8);
        doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth - 14, 17, { align: "right" });

        // Report Subtitle & Filter summary
        doc.setTextColor(30, 41, 59);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.text(`Report Type: ${isBills ? "Pending Bills" : "Payments Received"}`, 14, 32);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text(
          `Time Filter: ${activeTimeFilter.toUpperCase()} | Total Records: ${filteredData.length} | Search Query: ${searchTerm ? `"${searchTerm}"` : "None"
          }`,
          14,
          38
        );

        // Table Header Settings
        const startY = 44;
        const rowHeight = 8;
        const cols = isBills
          ? [
            { label: "S/N", x: 14, width: 12 },
            { label: "Bill Id", x: 26, width: 34 },
            { label: "Name", x: 60, width: 62 },
            { label: "Payer Id", x: 122, width: 28 },
            { label: "Service", x: 150, width: 55 },
            { label: "Amount", x: 205, width: 35 },
            { label: "Date", x: 240, width: 25 },
            { label: "Status", x: 265, width: 18 },
          ]
          : [
            { label: "S/N", x: 14, width: 12 },
            { label: "PAYMENT ID", x: 26, width: 34 },
            { label: "PAYER NAME", x: 60, width: 60 },
            { label: "PAYER ID", x: 120, width: 26 },
            { label: "SERVICE", x: 146, width: 50 },
            { label: "AMOUNT (NGN)", x: 196, width: 32 },
            { label: "METHOD", x: 228, width: 26 },
            { label: "DATE", x: 254, width: 22 },
            { label: "STATUS", x: 276, width: 14 },
          ];

        // Header Background
        doc.setFillColor(241, 245, 249);
        doc.rect(14, startY, pageWidth - 28, rowHeight, "F");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(30, 41, 59);

        cols.forEach((col) => {
          doc.text(col.label, col.x, startY + 5.5);
        });

        // Table Rows
        let currentY = startY + rowHeight;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);

        filteredData.forEach((row, index) => {
          // Check for page overflow
          if (currentY + rowHeight > pageHeight - 16) {
            doc.addPage();
            currentY = 20;

            // Re-render header on new page
            doc.setFillColor(241, 245, 249);
            doc.rect(14, currentY, pageWidth - 28, rowHeight, "F");
            doc.setFont("helvetica", "bold");
            doc.setFontSize(8);
            doc.setTextColor(30, 41, 59);
            cols.forEach((col) => {
              doc.text(col.label, col.x, currentY + 5.5);
            });
            currentY += rowHeight;
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7.5);
          }

          // Alternating background
          if (index % 2 === 1) {
            doc.setFillColor(248, 250, 252);
            doc.rect(14, currentY, pageWidth - 28, rowHeight, "F");
          }

          doc.setTextColor(51, 65, 85);

          if (isBills) {
            doc.text(String(index + 1), 14, currentY + 5.5);
            doc.text(String(row.billId || "-").slice(0, 18), 26, currentY + 5.5);
            doc.text(String(row.name || "-").slice(0, 32), 60, currentY + 5.5);
            doc.text(String(row.payerId || row.payId || "-").slice(0, 15), 122, currentY + 5.5);
            doc.text(String(row.service || "-").slice(0, 28), 150, currentY + 5.5);
            const amtStr = (parseFloat(row.amount) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2 });
            doc.text(amtStr, 205, currentY + 5.5);
            doc.text(String(row.date || "-").slice(0, 12), 240, currentY + 5.5);
            doc.text(String(row.status || "-"), 265, currentY + 5.5);
          } else {
            doc.text(String(index + 1), 14, currentY + 5.5);
            doc.text(String(row.paymentId || "-").slice(0, 18), 26, currentY + 5.5);
            doc.text(String(row.name || "-").slice(0, 30), 60, currentY + 5.5);
            doc.text(String(row.payerId || row.payId || "-").slice(0, 14), 120, currentY + 5.5);
            doc.text(String(row.service || "-").slice(0, 26), 146, currentY + 5.5);
            const amtStr = (parseFloat(row.amount) || 0).toLocaleString("en-NG", { minimumFractionDigits: 2 });
            doc.text(amtStr, 196, currentY + 5.5);
            doc.text(String(row.paymentMethod || "-").slice(0, 14), 228, currentY + 5.5);
            doc.text(String(row.date || "-").slice(0, 12), 254, currentY + 5.5);
            doc.text(String(row.status || "-"), 276, currentY + 5.5);
          }

          // Subtle divider line
          doc.setDrawColor(226, 232, 240);
          doc.line(14, currentY + rowHeight, pageWidth - 14, currentY + rowHeight);
          currentY += rowHeight;
        });

        // Footer on last page
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text("Lagos State Government Utility Service Management • Confidential Internal Report", 14, pageHeight - 8);

        doc.save(`${filenameBase}.pdf`);
        showToast(`Exported ${filteredData.length} records to PDF successfully!`, "success");
      }
    } catch (err) {
      console.error("Export error:", err);
      showToast("Failed to export data. Please try again.", "error");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F9FAFB]">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar />

        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Page Header */}
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 tracking-tight">
                Reconciliation
              </h1>
              <p className="text-sm sm:text-base text-zinc-500 mt-1">
                Track bills and payments on the system here
              </p>
            </div>

            {/* Toast Notification */}
            {toast.show && (
              <div
                className={`flex items-center justify-between p-3.5 rounded-xl border shadow-sm text-sm transition-all duration-300 ${toast.type === "success"
                  ? "bg-green-50 text-green-800 border-green-200"
                  : toast.type === "error"
                    ? "bg-red-50 text-red-800 border-red-200"
                    : "bg-blue-50 text-blue-800 border-blue-200"
                  }`}
              >
                <div className="flex items-center space-x-2">
                  <span className="font-semibold">
                    {toast.type === "success" ? "✓" : toast.type === "error" ? "!" : "i"}
                  </span>
                  <span>{toast.message}</span>
                </div>
                <button
                  onClick={() => setToast({ show: false, message: "", type: "info" })}
                  className="text-zinc-400 hover:text-zinc-600 cursor-pointer ml-4"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* --- Summary Cards Section --- */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6">
              {/* Card 1: Unpaid Bills */}
              <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-xs hover:shadow-sm transition-all duration-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-zinc-500">Unpaid bills</span>

                  {/* Dropdown Filter */}
                  <div className="relative inline-block">
                    <select
                      value={unpaidBillsFilter}
                      onChange={(e) => setUnpaidBillsFilter(e.target.value)}
                      className="appearance-none bg-zinc-100 hover:bg-zinc-200/70 border border-transparent rounded-lg pl-3 pr-7 py-1 text-xs font-medium text-zinc-600 focus:outline-none cursor-pointer transition"
                    >
                      {CARD_FILTER_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-500">
                      <ChevronDownIcon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="text-3xl lg:text-4xl font-bold text-[#007836] tracking-tight">
                    {(Number(unpaidBillsCount) || 0).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Card 2: Amount of Unpaid Bills */}
              <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-xs hover:shadow-sm transition-all duration-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-zinc-500">Amount of unpaid bills</span>

                  {/* Dropdown Filter */}
                  <div className="relative inline-block">
                    <select
                      value={unpaidAmountFilter}
                      onChange={(e) => setUnpaidAmountFilter(e.target.value)}
                      className="appearance-none bg-zinc-100 hover:bg-zinc-200/70 border border-transparent rounded-lg pl-3 pr-7 py-1 text-xs font-medium text-zinc-600 focus:outline-none cursor-pointer transition"
                    >
                      {CARD_FILTER_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-500">
                      <ChevronDownIcon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="text-3xl lg:text-4xl font-bold text-[#007836] tracking-tight">
                    ₦{(Number(unpaidBillsAmount) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              {/* Card 3: Payment Made */}
              <div className="bg-white rounded-2xl p-5 border border-zinc-200/80 shadow-xs hover:shadow-sm transition-all duration-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-zinc-500">Payment made</span>

                  {/* Dropdown Filter */}
                  <div className="relative inline-block">
                    <select
                      value={paymentMadeFilter}
                      onChange={(e) => setPaymentMadeFilter(e.target.value)}
                      className="appearance-none bg-zinc-100 hover:bg-zinc-200/70 border border-transparent rounded-lg pl-3 pr-7 py-1 text-xs font-medium text-zinc-600 focus:outline-none cursor-pointer transition"
                    >
                      {CARD_FILTER_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-500">
                      <ChevronDownIcon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-end justify-between gap-4">
                  <div className="text-3xl lg:text-4xl font-bold text-[#007836] tracking-tight">
                    ₦{(Number(paymentMadeAmount) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="flex items-center gap-6 pb-0.5">
                    <div>
                      <div className="text-base sm:text-lg font-bold text-zinc-900 tracking-tight">
                        {binPurchaseAmount}
                      </div>
                      <div className="text-xs font-medium text-[#007836]">
                        Bin Purchase
                      </div>
                    </div>
                    <div>
                      <div className="text-base sm:text-lg font-bold text-zinc-900 tracking-tight">
                        {wasteDisposalAmount}
                      </div>
                      <div className="text-xs font-medium text-[#007836]">
                        Waste disposal
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* --- Table Controls & Data --- */}
            <div className="space-y-4">
              {/* Row 1: Tabs on Left, Export Data Button on Opposite Side (Right) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {/* Tabs Navigation (Left side) */}
                <div className="flex items-center space-x-6">
                  {["Pending bills", "Payments"].map((tab) => {
                    const isActive = activeTab === tab;
                    return (
                      <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`pb-2 text-sm font-semibold transition cursor-pointer ${
                          isActive
                            ? "text-[#007836] border-b-2 border-[#007836]"
                            : "text-zinc-500 hover:text-zinc-800"
                        }`}
                      >
                        {tab}
                      </button>
                    );
                  })}
                </div>

                {/* Opposite Side (Right): Export Data Button */}
                <div className="relative self-start sm:self-auto" ref={exportMenuRef}>
                  <button
                    onClick={() => setIsExportOpen(!isExportOpen)}
                    disabled={isExporting}
                    className="inline-flex items-center px-4 py-2 bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 text-sm font-medium rounded-xl shadow-2xs transition cursor-pointer disabled:opacity-50"
                  >
                    <span>{isExporting ? "Exporting..." : "Export data"}</span>
                  </button>

                  {/* Export Format Dropdown Menu */}
                  {isExportOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-zinc-200 py-1.5 z-40">
                      <div className="px-3.5 py-1.5 border-b border-zinc-100 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Export {activeTab}
                      </div>
                      <button
                        onClick={() => handleExport("excel")}
                        className="w-full flex items-center gap-3 px-3.5 py-2 text-sm text-zinc-700 hover:bg-green-50 hover:text-green-800 transition text-left cursor-pointer"
                      >
                        <div className="p-1.5 rounded-lg bg-green-100 text-green-700">
                          <ExcelIcon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-xs text-zinc-800">Export as Excel</div>
                          <div className="text-[11px] text-zinc-400">Spreadsheet (.csv / .xlsx)</div>
                        </div>
                      </button>
                      <button
                        onClick={() => handleExport("pdf")}
                        className="w-full flex items-center gap-3 px-3.5 py-2 text-sm text-zinc-700 hover:bg-red-50 hover:text-red-800 transition text-left cursor-pointer"
                      >
                        <div className="p-1.5 rounded-lg bg-red-100 text-red-700">
                          <PdfIcon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-xs text-zinc-800">Export as PDF</div>
                          <div className="text-[11px] text-zinc-400">Document report (.pdf)</div>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Row 2: Search Bar on Left, Time Filters on Opposite Side (Right) */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-1">
                {/* Search Bar (Left side) */}
                <div className="w-full sm:w-80 md:w-96">
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-[#007836]">
                      <SearchIcon className="w-4 h-4 text-[#007836]" />
                    </span>
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search"
                      className="w-full pl-9 pr-9 py-2 text-sm bg-white border border-zinc-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#007836] focus:border-[#007836] transition placeholder-zinc-400 shadow-2xs"
                    />
                    {searchTerm && (
                      <button
                        onClick={() => setSearchTerm("")}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                        title="Clear search"
                      >
                        <CloseIcon className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Opposite Side (Right): Time Filters */}
                <div className="flex flex-wrap items-center gap-2">
                  {TABLE_TIME_FILTERS.map((f) => {
                    const isActive = activeTimeFilter === f.value;
                    return (
                      <button
                        key={f.value}
                        onClick={() => setActiveTimeFilter(f.value)}
                        className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition cursor-pointer ${
                          isActive
                            ? "bg-[#007836] text-white shadow-xs"
                            : "bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50"
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Table Data */}
              <div className="overflow-x-auto rounded-2xl border border-zinc-200/80 bg-white shadow-xs">
                {loading ? (
                  <div className="p-16 text-center text-zinc-500">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-green-600 mb-3"></div>
                    <p className="text-sm">Loading reconciliation records...</p>
                  </div>
                ) : (
                  <table className="min-w-full divide-y divide-zinc-100 text-left">
                    <thead>
                      <tr className="border-b border-zinc-100">
                        {/* S/N */}
                        <th
                          scope="col"
                          className="px-5 py-4 text-xs font-semibold text-zinc-900"
                        >
                          S/N
                        </th>

                        {/* Bill ID / Payment ID */}
                        <th
                          scope="col"
                          className="px-5 py-4 text-xs font-semibold text-zinc-900"
                        >
                          {activeTab === "Pending bills" ? "Bill ID" : "Payment ID"}
                        </th>

                        {/* Name */}
                        <th
                          scope="col"
                          className="px-5 py-4 text-xs font-semibold text-zinc-900"
                        >
                          Name
                        </th>

                        {/* PayerID */}
                        <th
                          scope="col"
                          className="px-5 py-4 text-xs font-semibold text-zinc-900"
                        >
                          PayerID
                        </th>

                        {/* Service */}
                        <th
                          scope="col"
                          className="px-5 py-4 text-xs font-semibold text-zinc-900"
                        >
                          Service
                        </th>

                        {/* Amount */}
                        <th
                          scope="col"
                          className="px-5 py-4 text-xs font-semibold text-zinc-900"
                        >
                          Amount (₦)
                        </th>

                        {/* Status */}
                        <th
                          scope="col"
                          className="px-5 py-4 text-xs font-semibold text-zinc-900"
                        >
                          Status
                        </th>

                        {/* Action */}
                        <th
                          scope="col"
                          className="px-5 py-4 text-xs font-semibold text-zinc-900"
                        >
                          Action
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-zinc-100 bg-white">
                      {paginatedData.length > 0 ? (
                        paginatedData.map((row, index) => {
                          const serialNumber = (currentPage - 1) * pageSize + index + 1;
                          const isBills = activeTab === "Pending bills";
                          const formattedAmount = (parseFloat(row.amount) || 0).toLocaleString("en-NG");
                          const isPayNow = row.actionType === "pay";

                          return (
                            <tr
                              key={row.id || index}
                              className="hover:bg-zinc-50/50 transition-colors duration-100"
                            >
                              {/* S/N */}
                              <td className="px-5 py-4 text-xs text-zinc-700 whitespace-nowrap">
                                {row.sn !== undefined ? row.sn : serialNumber}
                              </td>

                              {/* Bill ID */}
                              <td className="px-5 py-4 text-xs font-bold text-zinc-900 whitespace-nowrap">
                                {isBills ? row.billId : row.paymentId}
                              </td>

                              {/* Name */}
                              <td className="px-5 py-4 text-xs text-zinc-800 whitespace-nowrap">
                                {row.name}
                              </td>

                              {/* PayerID */}
                              <td className="px-5 py-4 text-xs text-zinc-700 whitespace-nowrap">
                                {row.payerId || row.payId || "N-146567"}
                              </td>

                              {/* Service */}
                              <td className="px-5 py-4 text-xs text-zinc-800 whitespace-nowrap">
                                {row.service}
                              </td>

                              {/* Amount (₦) */}
                              <td className="px-5 py-4 text-xs text-zinc-800 whitespace-nowrap">
                                {formattedAmount}
                              </td>

                              {/* Status Badge */}
                              <td className="px-5 py-4 whitespace-nowrap">
                                {isBills ? (
                                  <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-medium text-red-500 bg-red-50/80 border border-red-200">
                                    {row.status || "Pending"}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-medium text-green-700 bg-green-50/80 border border-green-200">
                                    {row.status || "Successful"}
                                  </span>
                                )}
                              </td>

                              {/* Action Link */}
                              <td className="px-5 py-4 whitespace-nowrap">
                                <button
                                  onClick={() => handleAction(row)}
                                  className="text-xs sm:text-sm font-medium text-[#007836] hover:underline cursor-pointer"
                                >
                                  {isBills
                                    ? isPayNow
                                      ? "Pay now"
                                      : "View bill"
                                    : "View receipt"}
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td
                            colSpan={8}
                            className="px-6 py-12 text-center text-zinc-400 text-sm"
                          >
                            <div className="max-w-xs mx-auto space-y-2">
                              <p className="font-semibold text-zinc-600">No records found</p>
                              <p className="text-xs">
                                Try changing your search query or adjusting the time filter.
                              </p>
                              <button
                                onClick={() => {
                                  setSearchTerm("");
                                  setActiveTimeFilter("mtd");
                                }}
                                className="mt-2 text-xs font-semibold text-[#007836] hover:underline cursor-pointer"
                              >
                                View all {activeTab}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Pagination Controls */}
              {filteredData.length > 0 && (
                <div className="flex items-center justify-between pt-1">
                  {/* Left: Page [ 1 ] of 5 */}
                  <div className="flex items-center text-sm text-zinc-600">
                    <span>Page</span>
                    <input
                      type="number"
                      min={1}
                      max={totalPages}
                      value={currentPage}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (!isNaN(val) && val >= 1 && val <= totalPages) {
                          setCurrentPage(val);
                        }
                      }}
                      className="w-10 h-7 border border-zinc-200 rounded text-center text-xs font-medium text-zinc-700 mx-1.5 bg-white shadow-2xs focus:outline-none focus:ring-1 focus:ring-[#007836]"
                    />
                    <span>of {totalPages}</span>
                  </div>

                  {/* Right: Square < and > buttons */}
                  <div className="flex items-center space-x-1.5">
                    <button
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="w-7 h-7 rounded bg-zinc-200 text-zinc-500 hover:bg-zinc-300 disabled:opacity-50 transition cursor-pointer flex items-center justify-center"
                      title="Previous page"
                    >
                      <ChevronLeftIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="w-7 h-7 rounded bg-[#007836] text-white hover:bg-[#00602b] disabled:opacity-50 transition cursor-pointer flex items-center justify-center"
                      title="Next page"
                    >
                      <ChevronRightIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
