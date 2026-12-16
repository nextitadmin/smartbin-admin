import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/apiConfig';
import Sidebar from '../components/LawmaAdmin/Sidebar';
import Topbar from '../components/LawmaAdmin/Topbar';
import SmartbinManagementSkeleton from '../components/SmartbinManagementSkeleton';
import SmartbinProgress from '../components/LawmaAdmin/SmartbinProgress';


// --- Helper Components ---
import {  DeliveredIcon, TwoUsersIcon, WalletIcon, ChevronLeftIcon, ChevronRightIcon } from '../components/icons';

// Table Icons
const EllipsisVerticalIcon = ({ className }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
    </svg>
);

const SortIcon = ({ direction }) => (
    <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={direction === 'asc' ? "M5 15l7-7 7 7" : direction === 'desc' ? "M19 9l-7 7-7-7" : "M8 9l4-4 4 4m0 6l-4 4-4-4"} />
    </svg>
);

const MagnifyingGlassIcon = ({ className }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
);

const LoadingSpinnerIcon = ({ className }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
);

// Format date helper (e.g., 21-01-25)
const formatDateSafe = (rawDate) => {
    if (!rawDate) return 'N/A';
    try {
        const d = new Date(rawDate);
        if (isNaN(d.getTime())) return String(rawDate);
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = String(d.getFullYear()).slice(-2);
        return `${day}-${month}-${year}`;
    } catch {
        return 'N/A';
    }
};

const formatNameFromEmail = (email) => {
    if (!email || typeof email !== 'string') return null;
    const prefix = email.split('@')[0];
    if (!prefix) return null;
    const parts = prefix.split(/[._-]/).filter(Boolean);
    if (!parts.length) return null;
    return parts.map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(' ');
};

const parseNameAndEmail = (rawName, existingEmail = '') => {
    let name = (rawName && typeof rawName === 'string') ? rawName.trim() : '';
    let email = (existingEmail && typeof existingEmail === 'string') ? existingEmail.trim() : '';

    if (name) {
        // Extract embedded email if present in the name string (e.g. "James Abashi  j4jonaco@gmail.com")
        const emailMatch = name.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
        if (emailMatch) {
            if (!email || email.toLowerCase() === 'n/a') {
                email = emailMatch[1];
            }
            name = name.replace(emailMatch[0], '').replace(/\s{2,}/g, ' ').trim();
        }
    }

    // If name is empty or is literally 'N/A', derive readable name from email
    if (!name || name.toLowerCase() === 'n/a') {
        if (email && email.toLowerCase() !== 'n/a') {
            name = formatNameFromEmail(email) || 'N/A';
        } else {
            name = 'N/A';
        }
    }

    return {
        name: name || 'N/A',
        email: email || 'N/A'
    };
};

// Custom Tooltip for the Bar Chart
const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
        const value = payload[0].value;
        const fullName = (payload[0] && payload[0].payload && payload[0].payload.fullName) ? payload[0].payload.fullName : label;
        const formattedValue = value >= 1000000 
            ? `${(value / 1000000).toFixed(1)}M` 
            : value >= 1000 
            ? `${(value / 1000).toFixed(0)}k` 
            : value.toString();
        
        return (
            <div className="bg-zinc-800 text-white p-3 rounded-lg shadow-lg">
                <p className="font-semibold">{fullName}</p>
                <p className="text-sm text-zinc-300">{`${formattedValue} users (${value.toLocaleString()} total)`}</p>
            </div>
        );
    }
    return null;
};

// Custom XAxis tick to show full LGA name on hover via native title
const CustomizedXAxisTick = (props) => {
    const { x, y, payload } = props;
    const label = payload && typeof payload.value !== 'undefined' ? payload.value : '';
    const title = (payload && payload.payload && payload.payload.fullName) ? payload.payload.fullName : label;
    return (
        <g transform={`translate(${x},${y})`}>
            <text title={title} dy={16} textAnchor="middle" fill="#525252" style={{ fontSize: 12 }}>
                {label}
            </text>
        </g>
    );
};


// --- Overview helpers (stats are derived from GET /lawma/smartbins/orders) ---
const OVERVIEW_PAGE_SIZE = 100;
const OVERVIEW_MAX_PAGES = 50;

const extractOrders = (response) => {
    const payload = response?.data?.data ?? response?.data ?? {};
    const list = [payload?.orders, payload?.records, payload?.items, payload?.data, payload,
        response?.data?.orders, response?.data?.records, response?.data]
        .find(Array.isArray) || [];
    const paging = payload?.paging || payload?.pagination || payload?.meta ||
        response?.data?.paging || response?.data?.pagination || null;
    return { list, paging };
};

// Load every order: first page tells us how many pages there are, the rest load in parallel
const fetchAllOrders = async () => {
    const first = extractOrders(await api.get('lawma/smartbins/orders', { params: { page: 1, limit: OVERVIEW_PAGE_SIZE } }));
    const total = Number(first.paging?.total ?? first.paging?.totalCount ?? first.paging?.totalRecords ?? 0);
    const limit = Number(first.paging?.limit ?? first.paging?.size ?? first.paging?.pageSize ?? OVERVIEW_PAGE_SIZE) || OVERVIEW_PAGE_SIZE;
    const pages = Math.min(
        OVERVIEW_MAX_PAGES,
        Number(first.paging?.pages ?? first.paging?.totalPages ?? (total ? Math.ceil(total / limit) : 1)) || 1
    );
    if (pages <= 1) return first.list;

    const rest = await Promise.all(
        Array.from({ length: pages - 1 }, (_, i) =>
            api.get('lawma/smartbins/orders', { params: { page: i + 2, limit: OVERVIEW_PAGE_SIZE } })
                .then((res) => extractOrders(res).list)
                .catch(() => [])
        )
    );
    return first.list.concat(...rest);
};

// 'smart' | 'non_smart' | null when the order doesn't say
const getOrderBinType = (o) => {
    const raw = String(o.binType || o.bin_type || o.binCategory || '').toLowerCase().replace(/[\s-]+/g, '_');
    if (!raw) return null;
    return raw.includes('non') ? 'non_smart' : 'smart';
};

const getOrderCustomerKey = (o) => {
    const key = o.userId || o.customerId || o.user?._id || o.user?.id || o.email || o.user?.email ||
        o.phoneNumber || o.phone || o.customerName || o.name;
    return key ? String(key).trim().toLowerCase() : null;
};

const KNOWN_LGAS = [
    'Agege', 'Ajeromi-Ifelodun', 'Alimosho', 'Amuwo-Odofin', 'Apapa', 'Badagry', 'Epe',
    'Eti-Osa', 'Ibeju-Lekki', 'Ifako-Ijaiye', 'Ikeja', 'Ikorodu', 'Kosofe', 'Lagos Island',
    'Lagos Mainland', 'Mushin', 'Ojo', 'Oshodi-Isolo', 'Shomolu', 'Surulere',
];

const detectOrderLga = (o) => {
    const explicit = o.lga || o.localGovernmentArea || o.user?.lga;
    if (explicit) return explicit;
    const text = [o.address, o.destination, o.deliveryAddress, o.delivery_address, o.user?.address]
        .filter((v) => typeof v === 'string').join(' ').toLowerCase().replace(/\s+/g, ' ');
    if (!text) return null;
    return KNOWN_LGAS.find((l) => text.includes(l.toLowerCase()) || text.includes(l.toLowerCase().replace('-', ' '))) || null;
};

// --- Main Component ---
export default function SmartbinManagement() {
    const navigate = useNavigate();
    const [stats, setStats] = useState({
        totalUsers: 0,
        smartBinRequests: 0,
        smartBinsDelivered: 0,
        userDistribution: [],
        recentlyDelivered: [],
    });
    const [loading, setLoading] = useState(true);
    const [requestsLoading, setRequestsLoading] = useState(false);
    const [activeTab, setActiveTab] = useState('overview');
    const [showTrackApplication, setShowTrackApplication] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [applicationDetails, setApplicationDetails] = useState(null);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [showProgressPage, setShowProgressPage] = useState(false);
    const [progressOrderId, setProgressOrderId] = useState(null);
    
    // Table state
    const [requests, setRequests] = useState([]);
    const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage] = useState(10);
    const [serverPaging, setServerPaging] = useState(null);
    const [actionMenuOpen, setActionMenuOpen] = useState(null);
    const [rowActionModal, setRowActionModal] = useState(false);
    const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });
    const modalRef = useRef();
    const isInitialMount = useRef(true);
    
    // Search and export state
    const [searchTerm, setSearchTerm] = useState('');
    const [isExporting, setIsExporting] = useState(false);
    
    // Filter state
    const [showFilter, setShowFilter] = useState(false);
    const [filters, setFilters] = useState({
        status: '',
        customerType: '',
        dateFrom: '',
        dateTo: ''
    });

    // Overview filter state for year and binType
    const [overviewYear, setOverviewYear] = useState(new Date().getFullYear().toString());
    const [overviewBinType, setOverviewBinType] = useState('smart');

    // --- TABLE HELPER FUNCTIONS ---
    const handleSort = (key) => {
        let direction = 'asc';
        if (sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const handleRowActionClick = (requestId, event) => {
        event.stopPropagation();
        const buttonRect = event.currentTarget.getBoundingClientRect();
        setDropdownPosition({
            // Use viewport coordinates since portal uses fixed positioning
            top: buttonRect.bottom + 8,
            left: buttonRect.right - 192 // 192px aligns with w-48
        });
        if (actionMenuOpen === requestId && rowActionModal) {
            setRowActionModal(false);
            setActionMenuOpen(null);
        } else {
            setActionMenuOpen(requestId);
            setRowActionModal(true);
        }
    };

    const closeActionMenu = () => {
        setActionMenuOpen(null);
        setRowActionModal(false);
    };

    const openTrackApplication = (request) => {
        setSelectedRequest(request);
        setProgressOrderId(request.id);
        setShowProgressPage(true);
        closeActionMenu();
    };

    const openTrackApplicationModal = async (request) => {
        setSelectedRequest(request);
        setShowTrackApplication(true);
        setDetailsLoading(true);
        setApplicationDetails(null);
        closeActionMenu();
        
        // Fetch detailed application information
        try {
            const details = await fetchApplicationDetails(request.id);
            setApplicationDetails(details);
        } catch (error) {
            console.error("Failed to fetch application details:", error);
            setApplicationDetails(request);
        } finally {
            setDetailsLoading(false);
        }
    };

    const closeTrackApplication = () => {
        setShowTrackApplication(false);
        setSelectedRequest(null);
        setApplicationDetails(null);
        setDetailsLoading(false);
    };

    const closeProgressPage = () => {
        setShowProgressPage(false);
        setProgressOrderId(null);
        setSelectedRequest(null);
    };

    // Filter functions
    const handleFilterChange = (key, value) => {
        setFilters(prev => ({ ...prev, [key]: value }));
    };

    const applyFilters = () => {
        setCurrentPage(1);
        setShowFilter(false);
        // Refetch data with new filters
        fetchSmartbinRequests(1);
    };

    const clearFilters = () => {
        setFilters({
            status: '',
            customerType: '',
            dateFrom: '',
            dateTo: ''
        });
        setCurrentPage(1);
        // Refetch data without filters
        fetchSmartbinRequests(1);
    };

    // Export functionality
    const handleExportData = async () => {
        setIsExporting(true);
        try {
            // Create CSV content
            const headers = ['S/N', 'Name', 'Customer type', 'Date', 'Address', 'Status'];
            const csvContent = [
                headers.join(','),
                ...filteredRequests.map((request, index) => [
                    index + 1,
                    `"${request.name}"`,
                    `"${request.customerType || 'Individual'}"`,
                    `"${request.date}"`,
                    `"${request.address}"`,
                    `"${request.status}"`
                ].join(','))
            ].join('\n');

            // Create and download file
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            const url = URL.createObjectURL(blob);
            link.setAttribute('href', url);
            link.setAttribute('download', `smartbin-requests-${new Date().toISOString().split('T')[0]}.csv`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (error) {
            console.error('Error exporting data:', error);
        } finally {
            setIsExporting(false);
        }
    };

    // Close dropdown portal and filter when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (rowActionModal && modalRef.current && !modalRef.current.contains(event.target)) {
                closeActionMenu();
            }
            if (showFilter && !event.target.closest('.relative')) {
                setShowFilter(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [rowActionModal, showFilter]);

    // Filter requests based on search term and filters
    const filteredRequests = requests.filter(request => {
        // Search filter
        const searchMatch = !searchTerm || (
            request.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (request.customerType && request.customerType.toLowerCase().includes(searchTerm.toLowerCase())) ||
            request.address.toLowerCase().includes(searchTerm.toLowerCase()) ||
            request.status.toLowerCase().includes(searchTerm.toLowerCase()) ||
            request.lga.toLowerCase().includes(searchTerm.toLowerCase())
        );

        // Status filter
        const statusMatch = !filters.status || request.status === filters.status;

        // Customer type filter
        const customerTypeMatch = !filters.customerType || request.customerType === filters.customerType;

        // Date range filter
        const dateMatch = !filters.dateFrom || !filters.dateTo || (
            request.date >= filters.dateFrom && request.date <= filters.dateTo
        );

        return searchMatch && statusMatch && customerTypeMatch && dateMatch;
    });

    // Calculate pagination
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const totalPages = serverPaging && serverPaging.pages ? serverPaging.pages : Math.ceil(filteredRequests.length / itemsPerPage);

    // Sort and paginate requests
    const sortedRequests = [...filteredRequests].sort((a, b) => {
        if (!sortConfig.key) return 0;
        
        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];
        
        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
    });

    const currentPageItems = serverPaging && serverPaging.pages ? sortedRequests : sortedRequests.slice(startIndex, endIndex);

    // Reset to first page when search term or filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, filters]);

    // Debounced search - refetch when searchTerm changes
    useEffect(() => {
        if (!isInitialMount.current) {
            const searchTimeout = setTimeout(() => {
                fetchSmartbinRequests(1);
            }, 500); // 500ms debounce

            return () => clearTimeout(searchTimeout);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchTerm]);

    // --- API LOGIC ---
    
    // Build overview data (stats, LGA chart) from GET /lawma/smartbins/orders
    const fetchSmartbinOverview = useCallback(async () => {
        const emptyStats = {
            totalUsers: 0,
            smartBinRequests: 0,
            smartBinsDelivered: 0,
            userDistribution: [],
            recentlyDelivered: [],
        };
        try {
            const orders = await fetchAllOrders();
            const year = Number(overviewYear);

            const inScope = orders.filter((o) => {
                const created = new Date(o.createdAt || o.datePending || o.date || o.orderDate || o.created_at);
                if (!isNaN(created.getTime()) && created.getFullYear() !== year) return false;
                const type = getOrderBinType(o);
                return !type || type === overviewBinType; // keep orders with no bin type recorded
            });

            const isDelivered = (o) => /deliver/.test(String(o.status || o.orderStatus || o.deliveryStatus || o.currentStatus || '').toLowerCase());

            const customers = new Set();
            const customersByLga = new Map();
            inScope.forEach((o) => {
                const key = getOrderCustomerKey(o);
                if (!key) return;
                customers.add(key);
                const lga = detectOrderLga(o) || 'Unknown';
                if (!customersByLga.has(lga)) customersByLga.set(lga, new Set());
                customersByLga.get(lga).add(key);
            });

            const toAbbr = (name) => {
                const cleaned = String(name || 'UNK').replace(/[^A-Za-z]/g, '');
                return cleaned.slice(0, 3).toUpperCase() || 'UNK';
            };

            const userDistribution = [...customersByLga.entries()]
                .map(([lgaName, set]) => ({
                    name: toAbbr(lgaName),
                    fullName: lgaName,
                    users: set.size,
                }))
                .sort((a, b) => b.users - a.users);

            setStats({
                totalUsers: customers.size,
                smartBinRequests: inScope.length,
                smartBinsDelivered: inScope.filter(isDelivered).length,
                userDistribution,
                recentlyDelivered: [],
            });
        } catch (error) {
            console.error('Error building smartbin overview from orders:', error);
            setStats(emptyStats);
        }
    }, [overviewYear, overviewBinType]);

    

    // Fetch smartbin requests/orders data: GET /api/v1/lawma/smartbins/orders
    const fetchSmartbinRequests = async (page = 1) => {
        setRequestsLoading(true);
        try {
            // Build query params: page & limit
            const params = {
                page,
                limit: itemsPerPage,
            };
            
            if (searchTerm && searchTerm.trim()) {
                params.search = searchTerm.trim();
            }
            if (filters.customerType && filters.customerType.trim()) {
                params.customerType = filters.customerType.trim();
            }
            if (filters.status && filters.status.trim()) {
                params.status = filters.status.trim();
            }
            if (filters.dateFrom) {
                params.dateFrom = filters.dateFrom;
            }
            if (filters.dateTo) {
                params.dateTo = filters.dateTo;
            }
            
            let response;
            try {
                response = await api.get('lawma/smartbins/orders', { params });
            } catch (err) {
                // If strict validation fails on additional query params, retry strictly with page & limit
                if (Object.keys(params).length > 2) {
                    response = await api.get('lawma/smartbins/orders', {
                        params: { page, limit: itemsPerPage }
                    });
                } else {
                    throw err;
                }
            }
                    
            const payload = response?.data?.data ?? response?.data ?? {};

            // Extract records/orders from varied backend shapes
            const rawRecords =
                Array.isArray(payload?.orders) ? payload.orders :
                Array.isArray(payload?.records) ? payload.records :
                Array.isArray(payload?.items) ? payload.items :
                Array.isArray(payload?.data) ? payload.data :
                Array.isArray(payload) ? payload :
                Array.isArray(response?.data?.records) ? response.data.records :
                Array.isArray(response?.data?.orders) ? response.data.orders :
                Array.isArray(response?.data?.items) ? response.data.items :
                Array.isArray(response?.data) ? response.data :
                [];

            // Transform records to requests/orders format
            const requestsData = rawRecords.map((record, index) => {
                const rawDate =
                    record.createdAt ||
                    record.datePending ||
                    record.dateProcessed ||
                    record.processedDate ||
                    record.date ||
                    record.orderDate ||
                    record.created_at;

                const approvedRaw = record.approvedDate || record.approved_date || record.dateAssigned || record.dateAddedToInventory;
                const deliveredRaw = record.deliveredDate || record.deliveredOn || record.delivered_date || record.dateDelivered;

                // Candidate names
                const candidateNames = [
                    record.customerName,
                    record.name,
                    record.customer,
                    record.fullName,
                    record.receiverName,
                    record.user ? `${record.user.firstName || ''} ${record.user.lastName || ''}`.trim() : null,
                    record.user?.fullName,
                    record.user?.name,
                    record.userName,
                    record.residentName,
                ];
                let rawCandidate = '';
                for (const c of candidateNames) {
                    if (c && typeof c === 'string' && c.trim() && c.trim().toLowerCase() !== 'n/a') {
                        rawCandidate = c.trim();
                        break;
                    }
                }
                if (!rawCandidate && record.customerName) {
                    rawCandidate = record.customerName;
                }

                const rawEmail = record.email || record.emailAddress || record.user?.email || '';
                const { name: resolvedName, email: resolvedEmail } = parseNameAndEmail(rawCandidate, rawEmail);

                const customerType =
                    record.customerType ||
                    record.userType ||
                    record.type ||
                    record.user?.customerType ||
                    record.user?.userType ||
                    'Resident';

                const email = resolvedEmail;

                const phone =
                    record.phoneNumber ||
                    record.phone ||
                    record.phone_number ||
                    record.user?.phoneNumber ||
                    record.user?.phone ||
                    'N/A';

                const rawAddress =
                    record.address ||
                    record.destination ||
                    record.deliveryAddress ||
                    record.delivery_address ||
                    record.location ||
                    record.street ||
                    record.customerAddress ||
                    record.customer_address ||
                    record.user?.address ||
                    record.user?.location ||
                    record.household?.address;

                const address = (rawAddress && typeof rawAddress === 'string' && rawAddress.trim() && rawAddress.trim().toLowerCase() !== 'n/a')
                    ? rawAddress.trim()
                    : (record.lga ? `${record.lga}, Lagos` : 'N/A');

                const status = (
                    record.status ||
                    record.orderStatus ||
                    record.deliveryStatus ||
                    record.currentStatus ||
                    'pending'
                ).toLowerCase();

                // LGA extraction: if not explicitly provided, detect from address / destination
                let lga = record.lga || record.localGovernmentArea || record.user?.lga;
                if (!lga && (address || record.destination)) {
                    const text = `${address} ${record.destination || ''}`.toLowerCase();
                    const knownLgas = [
                        'Agege', 'Ajeromi-Ifelodun', 'Alimosho', 'Amuwo-Odofin', 'Apapa',
                        'Badagry', 'Epe', 'Eti-Osa', 'Eti Osa', 'Ibeju-Lekki', 'Ibeju Lekki',
                        'Ifako-Ijaiye', 'Ikeja', 'Ikorodu', 'Kosofe', 'Lagos Island',
                        'Lagos Mainland', 'Mushin', 'Ojo', 'Oshodi-Isolo', 'Shomolu', 'Surulere'
                    ];
                    const matched = knownLgas.find(l => text.includes(l.toLowerCase()));
                    if (matched) lga = matched;
                }

                const orderIdVal = record.orderId || record.id || record._id || index;

                return {
                    id: orderIdVal,
                    orderId: orderIdVal,
                    name: resolvedName,
                    customerType,
                    email,
                    phone,
                    address,
                    destination: address,
                    status,
                    date: formatDateSafe(rawDate),
                    rawDate,
                    dateProcessed: rawDate,
                    approvedDate: formatDateSafe(approvedRaw) !== 'N/A' ? formatDateSafe(approvedRaw) : null,
                    deliveredDate: formatDateSafe(deliveredRaw) !== 'N/A' ? formatDateSafe(deliveredRaw) : null,
                    deliveredBy: record.deliveredBy || record.assignedTo || record.delivered_by || null,
                    lga: lga || 'Unknown',
                    binType: record.binType || record.type || record.bin_type || null,
                    notes: record.notes || record.description || null,
                    raw: record,
                };
            });
            
            setRequests(requestsData);

            // Asynchronously enrich items with missing addresses from the tracker endpoint
            const needsEnrichment = requestsData.filter(r => (!r.address || r.address === 'N/A' || r.address.endsWith(', Lagos')) && r.id);
            if (needsEnrichment.length > 0) {
                Promise.allSettled(
                    needsEnrichment.map(async (item) => {
                        const targetId = item.id || item.orderId;
                        if (!targetId) return null;
                        try {
                            let res;
                            try {
                                res = await api.get(`lawma/smartbins/${targetId}/tracker`);
                            } catch {
                                res = await api.get(`lawma/smartbins/application-details?applicationId=${targetId}`);
                            }
                            const tData = res?.data?.data ?? res?.data ?? {};
                            const rawTAddr = tData.address || tData.destination || null;
                            const email = tData.email || null;
                            const phone = tData.phoneNumber || tData.phone || null;
                            const lga = tData.lga || null;
                            const rawCust = tData.customerName || null;
                            return { id: item.id, addr: rawTAddr, email, phone, lga, custName: rawCust };
                        } catch {
                            return null;
                        }
                    })
                ).then(results => {
                    const enrichMap = {};
                    results.forEach(res => {
                        if (res.status === 'fulfilled' && res.value && (res.value.addr || res.value.custName)) {
                            enrichMap[res.value.id] = res.value;
                        }
                    });

                    if (Object.keys(enrichMap).length > 0) {
                        setRequests(prev => prev.map(req => {
                            const extra = enrichMap[req.id];
                            if (!extra) return req;

                            const finalAddr = (extra.addr && extra.addr.trim() && extra.addr.toLowerCase() !== 'n/a')
                                ? extra.addr.trim()
                                : req.address;

                            const { name: finalName, email: finalEmail } = parseNameAndEmail(
                                (extra.custName && extra.custName.trim().toLowerCase() !== 'n/a') ? extra.custName : req.name,
                                extra.email || req.email
                            );

                            return {
                                ...req,
                                address: finalAddr,
                                destination: finalAddr,
                                name: finalName || req.name,
                                phone: extra.phone || req.phone,
                                email: finalEmail || req.email,
                                lga: extra.lga || req.lga
                            };
                        }));
                    }
                });
            }

            // Extract paging metadata
            const paging =
                payload?.paging ||
                payload?.pagination ||
                payload?.meta ||
                response?.data?.paging ||
                response?.data?.pagination ||
                null;

            if (paging) {
                const pageNum = Number(paging.page ?? paging.currentPage ?? page);
                const totalCount = Number(paging.total ?? paging.totalCount ?? paging.totalRecords ?? paging.count ?? rawRecords.length);
                const limitNum = Number(paging.limit ?? paging.size ?? paging.pageSize ?? itemsPerPage);
                const pagesCount = Number(paging.pages ?? paging.totalPages ?? Math.max(1, Math.ceil(totalCount / limitNum)));

                setServerPaging({
                    page: pageNum,
                    total: totalCount,
                    pages: pagesCount,
                    limit: limitNum,
                    size: limitNum,
                });
                setCurrentPage(pageNum);
            } else {
                setServerPaging({
                    page,
                    total: rawRecords.length,
                    pages: Math.max(1, Math.ceil(rawRecords.length / itemsPerPage)),
                    limit: itemsPerPage,
                    size: itemsPerPage,
                });
                setCurrentPage(page);
            }
            
        } catch (error) {
            console.error('Error fetching smartbin orders:', error);
            setRequests([]);
            setServerPaging(null);
        } finally {
            setRequestsLoading(false);
        }
    };

    // Fetch application details for tracking
    const fetchApplicationDetails = async (id) => {
        try {
            let response;
            try {
                response = await api.get(`lawma/smartbins/${id}/tracker`);
            } catch (err) {
                response = await api.get(`lawma/smartbins/application-details?applicationId=${id}`);
            }
            
            // Transform the response to get the application details
            const raw = response?.data?.data ?? response?.data ?? {};
            const applicationDetails = (Array.isArray(raw?.records) && raw.records[0]) || raw;
            
            // Resolve customer name and extracted email
            let extractedEmail = applicationDetails.email || applicationDetails.emailAddress || '';
            let rawCustName = applicationDetails.customerName || applicationDetails.name || '';
            
            // If email is embedded in customerName (e.g. "James Abashi  j4jonaco@gmail.com")
            const emailMatch = typeof rawCustName === 'string' ? rawCustName.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/) : null;
            if (emailMatch) {
                if (!extractedEmail) extractedEmail = emailMatch[1];
                rawCustName = rawCustName.replace(emailMatch[0], '').trim();
            }

            let resolvedName = rawCustName && rawCustName.trim().toLowerCase() !== 'n/a' ? rawCustName.trim() : null;
            if (!resolvedName && applicationDetails.receiverName) resolvedName = applicationDetails.receiverName;
            if (!resolvedName && extractedEmail) resolvedName = formatNameFromEmail(extractedEmail);
            if (!resolvedName) resolvedName = rawCustName || 'N/A';

            // Resolve address
            const addr = applicationDetails.address || applicationDetails.destination || 'N/A';

            // Resolve LGA
            let lga = applicationDetails.lga || applicationDetails.localGovernmentArea;
            if (!lga && addr && addr !== 'N/A') {
                const knownLgas = [
                    'Agege', 'Ajeromi-Ifelodun', 'Alimosho', 'Amuwo-Odofin', 'Apapa',
                    'Badagry', 'Epe', 'Eti-Osa', 'Eti Osa', 'Ibeju-Lekki', 'Ibeju Lekki',
                    'Ifako-Ijaiye', 'Ikeja', 'Ikorodu', 'Kosofe', 'Lagos Island',
                    'Lagos Mainland', 'Mushin', 'Ojo', 'Oshodi-Isolo', 'Shomolu', 'Surulere'
                ];
                const matched = knownLgas.find(l => addr.toLowerCase().includes(l.toLowerCase()));
                if (matched) lga = matched;
            }

            // Resolve history/timeline
            const rawHistory =
                (Array.isArray(applicationDetails.applicationHistory) && applicationDetails.applicationHistory) ||
                (Array.isArray(applicationDetails.timeline) && applicationDetails.timeline) ||
                [];

            const statusVal = (
                applicationDetails.status ||
                rawHistory[0]?.status ||
                'pending'
            ).toLowerCase();

            const timeline = rawHistory.map((item, index) => {
                const st = item.status || (index === 0 ? statusVal : 'update');
                const desc = item.description || (
                    st === 'pending'
                        ? 'Application successful awaiting approval'
                        : st === 'approved'
                        ? 'Application approved'
                        : st === 'inventory'
                        ? 'Smart bin added to inventory'
                        : st === 'assigned'
                        ? 'Assigned for delivery'
                        : st === 'delivered'
                        ? 'Smart bin delivered successfully'
                        : st === 'activated'
                        ? 'Smart bin activated'
                        : `Status updated to ${st}`
                );
                return {
                    id: `${item.timestamp || index}-${index}`,
                    date: formatDateSafe(item.timestamp),
                    status: st,
                    description: desc
                };
            });

            // Transform the record to match our expected format
            const transformedDetails = {
                id: applicationDetails.id || applicationDetails.orderId || id,
                orderId: applicationDetails.orderId || applicationDetails.id || id,
                name: resolvedName,
                customerType: applicationDetails.customerType || 'Resident',
                email: extractedEmail || 'N/A',
                phone: applicationDetails.phoneNumber || applicationDetails.phone || 'N/A',
                address: addr,
                destination: addr,
                status: statusVal,
                date: formatDateSafe(applicationDetails.createdAt || applicationDetails.datePending || applicationDetails.dateProcessed || applicationDetails.date),
                approvedDate: formatDateSafe(applicationDetails.approvedDate || applicationDetails.dateAssigned || applicationDetails.dateAddedToInventory) !== 'N/A' ? formatDateSafe(applicationDetails.approvedDate || applicationDetails.dateAssigned || applicationDetails.dateAddedToInventory) : null,
                deliveredDate: formatDateSafe(applicationDetails.deliveredDate || applicationDetails.dateDelivered) !== 'N/A' ? formatDateSafe(applicationDetails.deliveredDate || applicationDetails.dateDelivered) : null,
                deliveredBy: applicationDetails.deliveredBy || applicationDetails.assignedTo || null,
                assignedTo: applicationDetails.assignedTo || null,
                receiverName: applicationDetails.receiverName || null,
                receiverType: applicationDetails.receiverType || null,
                quantity: applicationDetails.quantity || 1,
                lga: lga || 'Unknown',
                binType: applicationDetails.binType || 'smart',
                notes: applicationDetails.notes || applicationDetails.description || null,
                timeline
            };
            
            return transformedDetails;
        } catch (error) {
            console.error("Error fetching application details:", error);
            throw error;
        }
    };

   

    // Load data on component mount
    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            await Promise.all([
                fetchSmartbinOverview(),
                fetchSmartbinRequests(1)
            ]);
            setLoading(false);
            isInitialMount.current = false;
        };

        loadData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Refetch overview data when year or binType changes (but not on initial mount)
    useEffect(() => {
        // Only refetch if component has already loaded once (skip initial mount)
        if (!isInitialMount.current) {
            fetchSmartbinOverview();
        }
    }, [fetchSmartbinOverview]);

    if (loading) {
        return <SmartbinManagementSkeleton />;
    }

    // --- RENDER LOGIC ---
    // This is for the smartbin progress page
    if (showProgressPage) {
        return (
            <SmartbinProgress 
                onClose={closeProgressPage}
                orderData={selectedRequest}
            />
        );
    }
    // Status color function
    const statusColor = (status) => {
        switch (status) {
            case 'pending':
                return 'border-yellow-400 text-yellow-800 bg-yellow-50';
            case 'approved':
                return 'border-blue-400 text-blue-800 bg-blue-50';
            case 'delivered':
                return 'border-green-400 text-green-800 bg-green-50';
            case 'rejected':
                return 'border-red-400 text-red-800 bg-red-50';
            default:
                return 'border-gray-400 text-gray-800 bg-gray-50';
        }
    };

    const StatusBadge = ({ status }) => {
        return (
            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full border ${statusColor(status)}`}>
                {status}
            </span>
        );
    };

    return (
        <div className="flex min-h-screen bg-zinc-50">
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <Topbar />
                <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
                    <div className="max-w-8xl mx-auto">
                        {/* Header */}
                        <header className="mb-8">
                            <h1 className="md:text-3xl text-2xl font-bold text-zinc-800">Smart Bin Management</h1>
                            <p className="text-zinc-500 mt-1">Smartbins overview and requests</p>
                        </header>
                         {/* Active selection */}
                         <div className='inline-flex gap-7 text-lg mb-7 border-b border-b-2 border-zinc-200'>
                                <button
                                    type="button"
                                    className={`relative pb-2 -mb-[1.5px] transition-colors duration-300 ease-out
                        after:content-["\""] after:absolute after:left-0 after:-bottom-[1px] after:h-[2px] after:w-full after:bg-green-700
                        after:origin-left after:scale-x-0 after:transition-transform after:duration-300 after:ease-out
                        ${activeTab === 'overview'
                                            ? 'text-green-700 after:scale-x-100'
                                            : 'text-zinc-500 hover:text-zinc-700 after:scale-x-0'
                                        }`}
                                    onClick={() => setActiveTab('overview')}
                                >
                                    Overview
                                </button>
                                <button
                                    type="button"
                                    className={`relative pb-2 -mb-[1.5px] transition-colors duration-300 ease-out
                        after:content-["\""] after:absolute after:left-0 after:-bottom-[1px] after:h-[2px] after:w-full after:bg-green-700
                        after:origin-left after:scale-x-0 after:transition-transform after:duration-300 after:ease-out
                        ${activeTab === 'requests'
                                            ? 'text-green-700 after:scale-x-100'
                                            : 'text-zinc-500 hover:text-zinc-700 after:scale-x-0'
                                        }`}
                                    onClick={() => setActiveTab('requests')}
                                >
                                    Requests
                                </button>
                            </div>

                        <main className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                            {activeTab === 'overview' && (
                                <>
                                <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-6">
                                {/* Info Cards */}
                                <div className="col-span-1 h-full">
                                    <div className="bg-white p-6 rounded-xl shadow-sm flex flex-col items-start space-y-2 h-full">
                                        <div className="p-1 rounded-full">
                                            <TwoUsersIcon />
                                        </div>
                                        <div className="flex flex-col space-y-2">
                                            <h4 className="text-zinc-500 sm:text-sm">Total SmartBin users</h4>
                                            <p className="text-3xl font-bold text-zinc-800">{stats.totalUsers?.toLocaleString() || '0'}</p>
                                        </div>
                                    </div>
                                </div>
                                <div className="col-span-1 h-full">
                                    <div className="bg-white p-6 rounded-xl shadow-sm flex flex-col items-start space-y-2 h-full">
                                        <div className="p-3 rounded-full bg-green-800">
                                            <WalletIcon />
                                        </div>
                                        <div className="flex flex-col space-y-2">
                                            <h4 className="text-zinc-500 sm:text-sm">Smart Bin requests</h4>
                                            <p className="text-3xl font-bold text-zinc-800">{stats.smartBinRequests?.toLocaleString() || '0'}</p>
                                        </div>
                                    </div>
                                </div>
                                <div className="col-span-1 h-full">
                                    <div className="bg-white p-6 rounded-xl shadow-sm flex flex-col items-start space-y-2 h-full">
                                        <div className="p-3 rounded-full">
                                            <DeliveredIcon />
                                        </div>
                                        <div className="flex flex-col space-y-2">
                                            <h4 className="text-zinc-500 sm:text-sm">Smart Bin Delivered</h4>
                                            <p className="text-3xl font-bold text-zinc-800">{stats.smartBinsDelivered?.toLocaleString() || '0'}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Main Chart Section */}
                            <div className="lg:col-span-3 bg-white p-6 rounded-xl shadow-sm">
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6">
                                    <div>
                                        <h3 className="text-zinc-500">Total SmartBin Users</h3>
                                        <p className="text-4xl font-bold text-zinc-800">{stats.totalUsers?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}</p>
                                    </div>
                                    <div className="flex items-center space-x-2 mt-4 sm:mt-0">
                                        <select 
                                            className="bg-zinc-100 border-none rounded-md px-3 py-2 text-sm font-medium text-zinc-700 focus:ring-2 focus:ring-green-500"
                                            value={overviewBinType}
                                            onChange={(e) => setOverviewBinType(e.target.value)}
                                        >
                                            <option value="smart">Smart Bin</option>
                                            <option value="non_smart">Non-Smart Bin</option>
                                        </select>
                                        <select 
                                            className="bg-zinc-100 border-none rounded-md px-3 py-2 text-sm font-medium text-zinc-700 focus:ring-2 focus:ring-green-500"
                                            value={overviewYear}
                                            onChange={(e) => setOverviewYear(e.target.value)}
                                        >
                                            <option value={new Date().getFullYear().toString()}>This year</option>
                                            <option value={(new Date().getFullYear() - 1).toString()}>Last year</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Chart */}
                                <div className="w-full h-80">
                                    {(() => {
                                        if (stats?.userDistribution && stats.userDistribution.length > 0) {
                                            const maxValue = Math.max(...stats.userDistribution.map(item => item.users));
                                            
                                            return (
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <BarChart data={stats.userDistribution} margin={{ top: 20, right: 10, left: -20, bottom: 5 }}>
                                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                                        <XAxis dataKey="name" tick={<CustomizedXAxisTick />} axisLine={false} tickLine={false} />
                                                        <YAxis
                                                            tickFormatter={(tick) => {
                                                                if (tick >= 1000000) {
                                                                    return `${(tick / 1000000).toFixed(1)}M`;
                                                                } else if (tick >= 1000) {
                                                                    return `${(tick / 1000).toFixed(0)}k`;
                                                                }
                                                                return tick.toString();
                                                            }}
                                                            tick={{ fontSize: 12 }}
                                                            axisLine={false}
                                                            tickLine={false}
                                                            domain={[0, maxValue * 1.2]}
                                                            allowDataOverflow={false}
                                                        />
                                                        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(230, 240, 230, 0.5)' }} />
                                                        <Bar dataKey="users" radius={[4, 4, 0, 0]}>
                                                            {stats.userDistribution.map((entry, index) => (
                                                                <Cell key={`cell-${index}`} fill="#15803d" />
                                                            ))}
                                                        </Bar>
                                                    </BarChart>
                                                </ResponsiveContainer>
                                            );
                                        } else {
                                            return (
                                                <div className="flex items-center justify-center h-full text-zinc-500">
                                                    <p>No data available for chart</p>
                                                </div>
                                            );
                                        }
                                    })()}
                                </div>
                                <p className="sm:text-center text-sm text-zinc-500 mt-2">User Distribution by LGA</p>
                            </div>
                                </>
                            )}

                            {/* Info Cards and Recent Deliveries */}
                            


                            {/* Table Section - Only show when requests tab is active */}
                            {activeTab === 'requests' && (
                                <>
                                {requestsLoading ? (
                                    <div className="lg:col-span-3 bg-white rounded-2xl shadow-sm overflow-x-auto">
                                        <div className="p-6">
                                            <div className="animate-pulse">
                                                <div className="w-full min-w-[900px] table-auto border-collapse">
                                                    <div className="border-b border-zinc-200">
                                                        <div className="flex space-x-6 py-4">
                                                            {[...Array(7)].map((_, index) => (
                                                                <div key={index} className="h-4 bg-zinc-200 rounded w-20"></div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                    <div className="divide-y divide-zinc-200">
                                                        {[...Array(5)].map((_, index) => (
                                                            <div key={index} className="flex space-x-6 py-4">
                                                                <div className="h-4 bg-zinc-200 rounded w-8"></div>
                                                                <div className="h-4 bg-zinc-200 rounded w-32"></div>
                                                                <div className="h-4 bg-zinc-200 rounded w-24"></div>
                                                                <div className="h-4 bg-zinc-200 rounded w-20"></div>
                                                                <div className="h-4 bg-zinc-200 rounded w-48"></div>
                                                                <div className="h-4 bg-zinc-200 rounded w-16"></div>
                                                                <div className="h-4 bg-zinc-200 rounded w-8"></div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                    <div className="lg:col-span-3 mb-4 flex flex-col md:flex-row md:items-center justify-between gap-4 w-full">
                                <div className="relative flex-grow w-full md:w-auto">
                                    <input
                                        type="text"
                                        placeholder="Search members"
                                        className="lg:w-1/3 p-2 pl-10 border border-zinc-300 bg-white rounded-xl focus:ring focus:outline-none focus:ring-green-700 focus:border-green-700 w-full"
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-zinc-400" />
                                </div>

                                {/* Filter and Export */}
                                <div className="flex flex-col md:flex-row gap-2 flex-shrink-0">

                                <div className="relative">
                                    <button 
                                        onClick={() => setShowFilter(!showFilter)}
                                        className="px-4 py-3 text-sm font-medium text-zinc-700 bg-white border border-zinc-300 rounded-xl hover:bg-zinc-50 disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2 transition w-full"
                                    >
                                        Filter
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </button>
                                    
                                    {showFilter && (
                                        <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-zinc-200 z-50 p-4">
                                            <div className="flex justify-end items-center mb-2">
                                                
                                                <button
                                                    onClick={() => setShowFilter(false)}
                                                    className="text-zinc-500 hover:text-zinc-700 transition-colors"
                                                >
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                    </svg>
                                                </button>
                                            </div>
                                            <div className="space-y-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-zinc-700 mb-2">Status</label>
                                                    <select
                                                        value={filters.status}
                                                        onChange={(e) => handleFilterChange('status', e.target.value)}
                                                        className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                                    >
                                                        <option value="">All Status</option>
                                                        <option value="pending">Pending</option>
                                                        <option value="approved">Approved</option>
                                                        <option value="delivered">Delivered</option>
                                                        {/* <option value="rejected">Rejected</option> */}
                                                    </select>
                                                </div>
                                                
                                                <div>
                                                    <label className="block text-sm font-medium text-zinc-700 mb-2">Customer Type</label>
                                                    <select
                                                        value={filters.customerType}
                                                        onChange={(e) => handleFilterChange('customerType', e.target.value)}
                                                        className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                                    >
                                                        <option value="">All Types</option>
                                                        <option value="Resident">Resident</option>
                                                        <option value="Corporate">Corporate</option>
                                                        <option value="Facility">Facility Manager</option>
                                                    </select>
                                                </div>
                                                
                                                <div className="grid grid-cols-2 gap-2">
                                                    <div>
                                                        <label className="block text-sm font-medium text-zinc-700 mb-2">From Date</label>
                                                        <input
                                                            type="date"
                                                            value={filters.dateFrom}
                                                            onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
                                                            className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-zinc-700 mb-2">To Date</label>
                                                        <input
                                                            type="date"
                                                            value={filters.dateTo}
                                                            onChange={(e) => handleFilterChange('dateTo', e.target.value)}
                                                            className="w-full p-2 border border-zinc-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                                        />
                                                    </div>
                                                </div>
                                                
                                                <div className="flex gap-2 pt-2">
                                                    <button
                                                        onClick={applyFilters}
                                                        className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
                                                    >
                                                        Apply
                                                    </button>
                                                    <button
                                                        onClick={clearFilters}
                                                        className="flex-1 px-4 py-2 bg-zinc-200 text-zinc-700 rounded-lg hover:bg-zinc-300 transition"
                                                    >
                                                        Clear
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <button
                                    onClick={handleExportData}
                                    disabled={isExporting}
                                    className="px-4 py-3 text-sm font-medium text-zinc-700 bg-white border border-zinc-300 rounded-xl hover:bg-zinc-50 disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2 transition"
                                >
                                    {isExporting ? (
                                        <>
                                            <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
                                            Exporting...
                                        </>
                                    ) : (
                                        <>Export  data</>
                                    )}
                                </button>
                                </div>
                            </div>
                            
                                <div className="lg:col-span-3 bg-white border border-zinc-200 rounded-xl overflow-x-auto mt-2">
                                    <div className="p-0">
                                        <table className="w-full table-auto border-collapse">
                                            <thead>
                                                <tr>
                                                    <th className="px-4 py-3 text-left text-sm font-medium uppercase tracking-wider text-zinc-700 cursor-pointer w-12" onClick={() => handleSort('id')}>
                                                        <div className="flex items-center">
                                                            SN
                                                            <SortIcon direction={sortConfig.key === 'id' ? sortConfig.direction : null} />
                                                        </div>
                                                    </th>
                                                    <th className="px-4 py-3 text-left text-sm font-medium uppercase tracking-wider text-zinc-700 cursor-pointer" onClick={() => handleSort('name')}>
                                                        <div className="flex items-center">
                                                            Name
                                                            <SortIcon direction={sortConfig.key === 'name' ? sortConfig.direction : null} />
                                                        </div>
                                                    </th>
                                                    <th className="px-4 py-3 text-left text-sm font-medium uppercase tracking-wider text-zinc-700 cursor-pointer w-48" onClick={() => handleSort('customerType')}>
                                                        <div className="flex items-center">
                                                            Customer type
                                                            <SortIcon direction={sortConfig.key === 'customerType' ? sortConfig.direction : null} />
                                                        </div>
                                                    </th>
                                                    <th className="px-4 py-3 text-left text-sm font-medium uppercase tracking-wider text-zinc-700 cursor-pointer w-24" onClick={() => handleSort('date')}>
                                                        <div className="flex items-center">
                                                            Date
                                                            <SortIcon direction={sortConfig.key === 'date' ? sortConfig.direction : null} />
                                                        </div>
                                                    </th>
                                                    <th className="px-4 py-3 text-left text-sm font-medium uppercase tracking-wider text-zinc-700 cursor-pointer" onClick={() => handleSort('address')}>
                                                        <div className="flex items-center">
                                                            Address
                                                            <SortIcon direction={sortConfig.key === 'address' ? sortConfig.direction : null} />
                                                        </div>
                                                    </th>
                                                    <th className="px-4 py-3 text-left text-sm font-medium uppercase tracking-wider text-zinc-700 cursor-pointer" onClick={() => handleSort('status')}>
                                                        <div className="flex items-center">
                                                            Status
                                                            <SortIcon direction={sortConfig.key === 'status' ? sortConfig.direction : null} />
                                                        </div>
                                                    </th>
                                                    <th className="px-4 py-3 text-left text-sm font-medium uppercase tracking-wider text-zinc-700">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {requestsLoading ? (
                                                    <tr>
                                                        <td colSpan="7" className="text-center py-10">
                                                            <div className="flex justify-center items-center gap-2 text-zinc-500">
                                                                <LoadingSpinnerIcon className="w-5 h-5 animate-spin" />
                                                                <span>Loading bin orders...</span>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ) : currentPageItems.length === 0 ? (
                                                    <tr>
                                                        <td colSpan="7" className="text-center py-10 text-zinc-500">
                                                            No bin orders found.
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    currentPageItems.map((request, index) => (
                                                        <tr key={request.id} className="border-b border-zinc-100 hover:bg-zinc-50 transition-colors">
                                                            <td className="px-4 py-3 text-sm text-zinc-700 whitespace-nowrap">{startIndex + index + 1}.</td>
                                                            <td className="px-4 py-3 text-sm text-zinc-900 whitespace-nowrap">{request.name}</td>
                                                            <td className="px-4 py-3 text-sm text-zinc-700 whitespace-nowrap">{request.customerType}</td>
                                                            <td className="px-4 py-3 text-sm text-zinc-700 whitespace-nowrap">{request.date}</td>
                                                            <td className="px-4 py-3 text-sm text-zinc-700 whitespace-nowrap">{request.address}</td>
                                                            <td className="px-4 py-3 text-sm whitespace-nowrap">
                                                                <StatusBadge status={request.status} />
                                                            </td>
                                                            <td className="px-4 py-3 whitespace-nowrap">
                                                                <div className="relative">
                                                                    <button
                                                                        onClick={(e) => handleRowActionClick(request.id, e)}
                                                                        type="button"
                                                                        className="p-1 text-zinc-500 hover:text-zinc-700"
                                                                    >
                                                                        <EllipsisVerticalIcon className="w-5 h-5" />
                                                                    </button>
                                                                    {/* Dropdown rendered via portal below */}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                        
                                    </div>
                                </div>
                                {/* Pagination - outside the table container */}
                                {totalPages > 1 && (
                                    <div className="lg:col-span-3 flex items-center justify-between w-full">
                                        <div className="flex items-center text-sm text-zinc-700">
                                            <span>
                                                Page {serverPaging && serverPaging.pages ? (serverPaging.page || 1) : currentPage} of {totalPages} total results {serverPaging?.total || 0}
                                            </span>
                                        </div>

                                        <div className="flex items-center space-x-2">
                                            <button
                                                onClick={() => serverPaging && serverPaging.pages ? fetchSmartbinRequests(Math.max((serverPaging.page || 1) - 1, 1)) : setCurrentPage(prev => Math.max(prev - 1, 1))}
                                                disabled={(serverPaging && serverPaging.pages ? (serverPaging.page || 1) === 1 : currentPage === 1)}
                                                className="px-3 py-2 text-sm font-medium text-zinc-700 bg-zinc-300 border border-zinc-300 hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                <ChevronLeftIcon className="h-4 w-4" />
                                            </button>

                                            <button
                                                onClick={() => serverPaging && serverPaging.pages ? fetchSmartbinRequests(Math.min((serverPaging.page || 1) + 1, totalPages)) : setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                                disabled={(serverPaging && serverPaging.pages ? (serverPaging.page || 1) === totalPages : currentPage === totalPages)}
                                                className="px-3 py-2 text-sm font-medium text-white bg-green-700 border border-zinc-300 hover:bg-green-800 disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                <ChevronRightIcon className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </div>
                                )}
                                </>
                                )}
                                </>
                            )}

                            {showTrackApplication && (
                                <>
                                    <div onClick={closeTrackApplication} className="fixed inset-0 bg-black/30 z-40" style={{ left: '256px' }}></div>
                                    <aside className="fixed top-0 right-0 h-full w-full sm:w-[420px] bg-white shadow-xl z-50 transform transition-transform duration-300 ease-out" style={{ right: '0px' }}>
                                        <div className="flex items-center justify-between p-4 border-b border-zinc-200">
                                            <h3 className="text-lg font-semibold text-zinc-800">Application details</h3>
                                            <button onClick={closeTrackApplication} className="text-zinc-500 hover:text-zinc-700">✕</button>
                                        </div>
                                        <div className="p-6 space-y-4 overflow-y-auto h-full">
                                            {detailsLoading ? (
                                                <div className="flex items-center justify-center py-8">
                                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
                                                    <span className="ml-2 text-zinc-600">Loading application details...</span>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="flex justify-between items-center py-2">
                                                        <p className="text-xs uppercase text-zinc-500">Order ID</p>
                                                        <p className="text-sm font-medium text-zinc-800">{applicationDetails?.id || selectedRequest?.id || 'N/A'}</p>
                                                    </div>
                                                    <div className="flex justify-between items-center py-2">
                                                        <p className="text-xs uppercase text-zinc-500">Date</p>
                                                        <p className="text-sm font-medium text-zinc-800">{applicationDetails?.date || selectedRequest?.date || 'N/A'}</p>
                                                    </div>
                                                    <div className="flex justify-between items-center py-2">
                                                        <p className="text-xs uppercase text-zinc-500">Name</p>
                                                        <p className="text-sm font-medium text-zinc-800 text-right max-w-[200px]">{applicationDetails?.name || selectedRequest?.name || 'N/A'}</p>
                                                    </div>
                                                    <div className="flex justify-between items-center py-2">
                                                        <p className="text-xs uppercase text-zinc-500">Customer type</p>
                                                        <p className="text-sm font-medium text-zinc-800">{applicationDetails?.customerType || selectedRequest?.customerType || 'N/A'}</p>
                                                    </div>
                                                    <div className="flex justify-between items-center py-2">
                                                        <p className="text-xs uppercase text-zinc-500">Phone number</p>
                                                        <p className="text-sm font-medium text-zinc-800">{applicationDetails?.phone || selectedRequest?.phone || 'N/A'}</p>
                                                    </div>
                                                    <div className="flex justify-between items-start py-2">
                                                        <p className="text-xs uppercase text-zinc-500">Email address</p>
                                                        <p className="text-sm font-medium text-zinc-800 text-right max-w-[200px] break-words">{applicationDetails?.email || selectedRequest?.email || 'N/A'}</p>
                                                    </div>
                                                    <div className="flex justify-between items-start py-2">
                                                        <p className="text-xs uppercase text-zinc-500">Address</p>
                                                        <p className="text-sm font-medium text-zinc-800 text-right max-w-[200px] break-words">{applicationDetails?.address || selectedRequest?.address || 'N/A'}</p>
                                                    </div>
                                                    <div className="flex justify-between items-center py-2">
                                                        <p className="text-xs uppercase text-zinc-500">Status</p>
                                                        <div><StatusBadge status={applicationDetails?.status || selectedRequest?.status} /></div>
                                                    </div>
                                                    {(applicationDetails?.status || selectedRequest?.status) === 'approved' && (
                                                        <div className="flex justify-between items-center py-2">
                                                            <p className="text-xs uppercase text-zinc-500">Approved date</p>
                                                            <p className="text-sm font-medium text-zinc-800">{applicationDetails?.approvedDate || selectedRequest?.approvedDate || 'N/A'}</p>
                                                        </div>
                                                    )}
                                                    {(applicationDetails?.status || selectedRequest?.status) === 'delivered' && (
                                                        <>
                                                            <div className="flex justify-between items-center py-2">
                                                                <p className="text-xs uppercase text-zinc-500">Delivered on</p>
                                                                <p className="text-sm font-medium text-zinc-800">{applicationDetails?.deliveredDate || selectedRequest?.deliveredDate || 'N/A'}</p>
                                                            </div>
                                                            <div className="flex justify-between items-center py-2">
                                                                <p className="text-xs uppercase text-zinc-500">Delivered by</p>
                                                                <p className="text-sm font-medium text-zinc-800">{applicationDetails?.deliveredBy || selectedRequest?.deliveredBy || 'N/A'}</p>
                                                            </div>
                                                        </>
                                                    )}
                                                    {/* Additional details from API */}
                                                    {applicationDetails && (
                                                        <>
                                                            {applicationDetails.quantity && (
                                                                <div className="flex justify-between items-center py-2">
                                                                    <p className="text-xs uppercase text-zinc-500">Quantity</p>
                                                                    <p className="text-sm font-medium text-zinc-800">{applicationDetails.quantity}</p>
                                                                </div>
                                                            )}
                                                            {applicationDetails.receiverType && (
                                                                <div className="flex justify-between items-center py-2">
                                                                    <p className="text-xs uppercase text-zinc-500">Receiver Type</p>
                                                                    <p className="text-sm font-medium text-zinc-800 capitalize">{applicationDetails.receiverType}</p>
                                                                </div>
                                                            )}
                                                            {applicationDetails.receiverName && (
                                                                <div className="flex justify-between items-center py-2">
                                                                    <p className="text-xs uppercase text-zinc-500">Receiver Name</p>
                                                                    <p className="text-sm font-medium text-zinc-800">{applicationDetails.receiverName}</p>
                                                                </div>
                                                            )}
                                                            {applicationDetails.lga && (
                                                                <div className="flex justify-between items-center py-2">
                                                                    <p className="text-xs uppercase text-zinc-500">LGA</p>
                                                                    <p className="text-sm font-medium text-zinc-800">{applicationDetails.lga}</p>
                                                                </div>
                                                            )}
                                                            {applicationDetails.binType && (
                                                                <div className="flex justify-between items-center py-2">
                                                                    <p className="text-xs uppercase text-zinc-500">Bin Type</p>
                                                                    <p className="text-sm font-medium text-zinc-800">{applicationDetails.binType}</p>
                                                                </div>
                                                            )}
                                                            {applicationDetails.notes && (
                                                                <div className="flex justify-between items-start py-2">
                                                                    <p className="text-xs uppercase text-zinc-500">Notes</p>
                                                                    <p className="text-sm font-medium text-zinc-800 text-right max-w-[200px] break-words">{applicationDetails.notes}</p>
                                                                </div>
                                                            )}
                                                            {Array.isArray(applicationDetails.timeline) && applicationDetails.timeline.length > 0 && (
                                                                <div className="pt-4 border-t border-zinc-200">
                                                                    <p className="text-xs uppercase font-semibold text-zinc-600 mb-3">Application History</p>
                                                                    <div className="space-y-3">
                                                                        {applicationDetails.timeline.map((item, index) => (
                                                                            <div key={item.id || index} className="flex items-start gap-3 p-2.5 bg-zinc-50 rounded-lg">
                                                                                <div className="w-2 h-2 rounded-full bg-green-600 mt-1 flex-shrink-0"></div>
                                                                                <div className="flex-1 min-w-0">
                                                                                    <div className="flex justify-between items-center gap-2">
                                                                                        <span className="font-medium text-xs text-zinc-900 capitalize">{item.status}</span>
                                                                                        <span className="text-[11px] text-zinc-400 whitespace-nowrap">{item.date}</span>
                                                                                    </div>
                                                                                    {item.description && (
                                                                                        <p className="text-xs text-zinc-600 mt-0.5">{item.description}</p>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </aside>
                                </>
                            )}

                            {/* Portal-based dropdown for row actions */}
                            {rowActionModal && actionMenuOpen !== null && createPortal(
                                (
                                    <div
                                        ref={modalRef}
                                        className="fixed z-[9999] bg-white rounded-lg shadow-lg border border-zinc-200 py-1 min-w-[192px]"
                                        style={{ top: dropdownPosition.top, left: dropdownPosition.left }}
                                    >
                                        <button 
                                            onClick={() => {
                                                const req = currentPageItems.find(r => String(r.id) === String(actionMenuOpen));
                                                if (req) openTrackApplication(req);
                                            }}
                                            className="w-full text-left px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-50 transition-colors duration-150"
                                        >
                                            View Details
                                        </button>
                                        <button 
                                            onClick={() => {
                                                const req = currentPageItems.find(r => String(r.id) === String(actionMenuOpen));
                                                if (req) openTrackApplicationModal(req);
                                            }}
                                            className="w-full text-left px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-50 transition-colors duration-150"
                                        >
                                            Track Application
                                        </button>
                                    </div>
                                ),
                                document.body
                            )}

                            
                        </main>
                    </div>
                </main>
            </div>
        </div>
    );
}
