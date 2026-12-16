import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Sidebar from '../components/LawmaAdmin/Sidebar';
import Topbar from '../components/LawmaAdmin/Topbar';
import api from '../api/apiConfig';
import { useNavigate } from 'react-router-dom';
import SkeletonLoader from '../components/SkeletonLoader';
import {
    PlusIcon,
    MagnifyingGlassIcon,
    ChevronDownIcon,
    ChevronUpDownIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    ArrowUpIcon,
    ArrowDownIcon,
    XMarkIcon,
    CheckCircleIconSolid,
    ExclamationTriangleIconSolid,
    LoadingSpinnerIcon,
    CheckIcon
} from '../components/icons';




const REPORT_TYPES = [
    { name: 'Revenue', value: 'revenue' },
    { name: 'Payment History', value: 'payment-history' },
    { name: 'Waste Pickup', value: 'waste-pickup' },
    { name: 'Waste Disposed', value: 'waste-disposed' },
    { name: 'Smart Bin Request', value: 'smartbin-request' },
    { name: 'Smart Bin Delivered', value: 'smartbin-delivered' },
    { name: 'User Registration', value: 'user-registration' },
    { name: 'Unpaid Bills', value: 'unpaid-bills' },
];

const LAGOS_LGAS = [
    'Agege', 'Ajeromi-Ifelodun', 'Alimosho', 'Amuwo-Odofin', 'Apapa', 'Badagry',
    'Epe', 'Eti-Osa', 'Ibeju-Lekki', 'Ifako-Ijaiye', 'Ikeja', 'Ikorodu', 'Kosofe',
    'Lagos Island', 'Lagos Mainland', 'Mushin', 'Ojo', 'Oshodi-Isolo', 'Shomolu', 'Surulere',
];

const getReportTypeLabel = (value) => {
    const match = REPORT_TYPES.find((t) => t.value === value);
    return match ? match.name : value || 'N/A';
};

const selectedReportType = (report) => {
    const match = REPORT_TYPES.find((t) => t.name === report || t.value === report);
    return match ? match.value : report;
};



const formatGenerationDate = (isoDateString) => {
    if (!isoDateString) return 'N/A';
    try {
        const date = new Date(isoDateString);
        const datePart = date.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
        const timePart = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
        return `${datePart} @ ${timePart}`;
    } catch (e) {
        console.log(e)
        return 'Invalid Date';
    }
};



// Main Component
const ReportsPage = () => {
    const [reports, setReports] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isGeneratingReport, setIsGeneratingReport] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const navigate = useNavigate();


    const [notification, setNotification] = useState({ message: '', type: '', visible: false });

    const [searchTerm, setSearchTerm] = useState('');
    const [filterReportType, setFilterReportType] = useState('All');
    const [filterStartDate, setFilterStartDate] = useState('');
    const [filterEndDate, setFilterEndDate] = useState('');

    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [limit] = useState(10);

    const [sortConfig, setSortConfig] = useState({ key: 'generationDate', direction: 'descending' });

    const [newReportName, setNewReportName] = useState('');
    const [newReportType, setNewReportType] = useState('');
    const [newReportStartDate, setNewReportStartDate] = useState('');
    const [newReportEndDate, setNewReportEndDate] = useState('');
    const [newReportLga, setNewReportLga] = useState('');
    const [lgaOptions, setLgaOptions] = useState(LAGOS_LGAS);

    useEffect(() => {
        const loadLgas = async () => {
            try {
                const { data } = await api.get('/utility/get-lgas');
                const list = Array.isArray(data) ? data : data?.data || [];
                const names = list
                    .map((l) => (typeof l === 'string' ? l : l?.name || l?.lgaName))
                    .filter(Boolean);
                if (names.length) setLgaOptions(names);
            } catch (error) {
                console.error('Error fetching LGAs, using default list:', error);
            }
        };
        loadLgas();
    }, []);


    const formatPeriodArrow = (periodObj, filtersObj) => {
        if (typeof periodObj === 'string' && periodObj.trim()) {
            return periodObj;
        }
        if (periodObj && periodObj.from && periodObj.to) {
            const [fromDay, fromMonth] = String(periodObj.from).split('/');
            const [toDay, toMonth] = String(periodObj.to).split('/');
            const fromDate = new Date(2025, parseInt(fromMonth, 10) - 1, parseInt(fromDay, 10));
            const toDate = new Date(2025, parseInt(toMonth, 10) - 1, parseInt(toDay, 10));
            const fromStr = `${fromDate.toLocaleString('en-US', { month: 'short' })} ${fromDay}`;
            const toStr = `${toDate.toLocaleString('en-US', { month: 'short' })} ${toDay}`;
            return (
                <span className="inline-flex items-center gap-1">
                    <span>{fromStr}</span>
                    <svg xmlns="http://www.w3.org/2000/svg" width="17" height="8" viewBox="0 0 17 8" fill="none" className="mx-1">
                        <path d="M12.875 0.875L16 4M16 4L12.875 7.125M16 4H1" stroke="#828282" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>{toStr}</span>
                </span>
            );
        }
        const rawStart = periodObj?.startDate || filtersObj?.startDate || filtersObj?.startdate;
        const rawEnd = periodObj?.endDate || filtersObj?.endDate || filtersObj?.enddate;
        if (rawStart && rawEnd) {
            const fromStr = new Date(rawStart).toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
            const toStr = new Date(rawEnd).toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
            return (
                <span className="inline-flex items-center gap-1">
                    <span>{fromStr}</span>
                    <svg xmlns="http://www.w3.org/2000/svg" width="17" height="8" viewBox="0 0 17 8" fill="none" className="mx-1">
                        <path d="M12.875 0.875L16 4M16 4L12.875 7.125M16 4H1" stroke="#828282" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>{toStr}</span>
                </span>
            );
        }
        return 'N/A';
    };

    const fetchReportsAPI = useCallback(async () => {
        setIsLoading(true);
        try {
            const response = await api.get('/lawma/admin/reports', {
                params: {
                    ...(filterReportType !== 'All' && { type: filterReportType }),
                    ...(searchTerm.trim() && { search: searchTerm.trim() }),
                    ...(filterStartDate && { startDate: new Date(`${filterStartDate}T00:00:00`).toISOString() }),
                    ...(filterEndDate && { endDate: new Date(`${filterEndDate}T23:59:59.999`).toISOString() }),
                    page,
                    limit,
                }
            });
            console.log("Reports data fetched successfully", response.data);

            const payload = response?.data ?? {};
            const inner = payload?.data ?? payload;
            const rawReports = Array.isArray(inner?.reports)
                ? inner.reports
                : Array.isArray(inner?.data)
                    ? inner.data
                    : Array.isArray(inner)
                        ? inner
                        : [];

            if (payload?.success || Array.isArray(rawReports)) {
                const reportList = rawReports.map((item) => {
                    const typeValue = item.reportType || item.type || '';
                    return {
                        id: item.reportId ?? item._id ?? item.id,
                        reportType: typeValue,
                        reportTypeLabel: getReportTypeLabel(typeValue),
                        reportTitle: item.reportName ?? item.report_title ?? item.title ?? getReportTypeLabel(typeValue),
                        period: formatPeriodArrow(item.period, item.filters),
                        generationDate: item.generationDate ?? item.generatedAt ?? item.createdAt ?? item.created_at,
                    };
                });
                setReports(reportList);
                const total = Number(
                    inner?.total ?? inner?.totalCount ?? inner?.totalRecords ?? payload?.total ?? reportList.length
                ) || 0;
                const pages = inner?.totalPages ?? payload?.totalPages ?? Math.max(1, Math.ceil(total / limit));
                setTotalPages(Math.max(1, Number(pages) || 1));
            } else {
                setReports([]);
                setTotalPages(1);
            }
        } catch (error) {
            console.error('Error fetching reports:', error);
            setReports([]);
            setTotalPages(1);
        } finally {
            setIsLoading(false);
        }
    }, [filterEndDate, filterReportType, filterStartDate, limit, page, searchTerm]);

    useEffect(() => {
        setPage(1);
    }, [searchTerm, filterReportType, filterStartDate, filterEndDate]);

    useEffect(() => {
        const timer = setTimeout(fetchReportsAPI, 350);
        return () => clearTimeout(timer);
    }, [fetchReportsAPI]);

    const showNotification = (message, type) => {
        setNotification({ message, type, visible: true });
        setTimeout(() => {
            setNotification({ message: '', type: '', visible: false });
        }, 3000);
    };

    const processedReports = useMemo(() => {
        let filtered = [...reports];
        if (sortConfig.key) {
            filtered.sort((a, b) => {
                let valA = a[sortConfig.key];
                let valB = b[sortConfig.key];
                if (sortConfig.key === 'generationDate' || sortConfig.key === 'periodStart' || sortConfig.key === 'periodEnd') {
                    valA = valA ? new Date(valA).getTime() : 0;
                    valB = valB ? new Date(valB).getTime() : 0;
                } else {
                    valA = String(valA || '').toLowerCase();
                    valB = String(valB || '').toLowerCase();
                }
                if (valA < valB) return sortConfig.direction === 'ascending' ? -1 : 1;
                if (valA > valB) return sortConfig.direction === 'ascending' ? 1 : -1;
                return 0;
            });
        }
        return filtered;
    }, [reports, sortConfig]);

    const requestSort = (key) => {
        let direction = 'ascending';
        if (sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };

    const handleOpenModal = () => {
        setNewReportName('');
        setNewReportLga('');
        setNewReportType('');
        setNewReportStartDate('');
        setNewReportEndDate('');
        setIsModalOpen(true);
    };
    const handleCloseModal = () => setIsModalOpen(false);

    // formatPeriod was unused; removed to satisfy eslint (no-unused-vars).



    const handleGenerateReportSubmit = async (e) => {
        e.preventDefault();
        if (!newReportName || !newReportType || !newReportStartDate || !newReportEndDate) {
            showNotification('Please fill all fields in the report form.', 'error');
            return;
        }
        if (new Date(newReportStartDate) > new Date(newReportEndDate)) {
            showNotification('Start date cannot be after end date.', 'error');
            return;
        }

        setIsGeneratingReport(true);
        const selectedType = selectedReportType(newReportType);

        try {
            const { data } = await api.post('/lawma/admin/reports/report', {
                reportName: newReportName,
                type: selectedType,
                ...(newReportLga && { lga: newReportLga }),
                startDate: new Date(`${newReportStartDate}T00:00:00`).toISOString(),
                endDate: new Date(`${newReportEndDate}T23:59:59.999`).toISOString()
            });
            if (data.success) {
                showNotification(data.message || 'Report generated successfully!', 'success');
                handleCloseModal();
                const reportObject = data.data?.id || data.data?._id || data.data?.reportId;
                if (reportObject) {
                    if (selectedType === 'smartbin-request' || selectedType === 'smartbin-delivered') {
                        localStorage.setItem('binreport', JSON.stringify(reportObject));
                        navigate('/smartbin-report');
                    } else if (selectedType === 'waste-pickup' || selectedType === 'waste-disposed') {
                        localStorage.setItem('wastereport', JSON.stringify(reportObject));
                        navigate('/waste-reports');
                    } else if (selectedType === 'payment-history' || selectedType === 'revenue' || selectedType === 'unpaid-bills') {
                        localStorage.setItem('paymentHistory', JSON.stringify(reportObject));
                        navigate('/payment-report');
                    }
                }
            } else {
                showNotification(data.message || 'Failed to generate report.', 'error');
            }
        } catch (error) {
            showNotification(error?.response?.data?.message || error.message || 'An error occurred while generating the report.', 'error');
        } finally {
            setIsGeneratingReport(false);
            fetchReportsAPI();
        }
    };

    const SortIcon = ({ columnKey }) => {
        if (sortConfig.key !== columnKey) {
            return <ChevronUpDownIcon className="ml-1 h-4 w-4 text-zinc-400" />;
        }
        if (sortConfig.direction === 'ascending') {
            return <ArrowUpIcon className="ml-1 h-4 w-4 text-green-700" />;
        }
        return <ArrowDownIcon className="ml-1 h-4 w-4 text-green-700" />;
    };

    const tableHeaders = [
        { key: 'reportTitle', label: 'Report Title' },
        { key: 'generationDate', label: 'Generation Date' },
        { key: 'period', label: 'Period' },
        { key: 'reportType', label: 'Report Type' },
    ];

    const [rowActionModal, setRowActionModal] = useState(false);
    const [currentDataId, setCurrentDataId] = useState({});
    const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
    const modalRef = useRef();

    const handleRowAction = (event, appId, reportType) => {
        event.stopPropagation();
        if (rowActionModal && currentDataId.id === appId) {
            setRowActionModal(false);
            return;
        }
        const rect = event.currentTarget.getBoundingClientRect();
        const menuWidth = 160;
        const menuHeight = 56;
        const openUpwards = rect.bottom + menuHeight + 12 > window.innerHeight;
        const top = openUpwards ? rect.top - menuHeight - 6 : rect.bottom + 6;
        const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));

        setMenuPosition({ top, left });
        setCurrentDataId({ id: appId, type: reportType });
        setRowActionModal(true);
    };

    useEffect(() => {
        function handleClickOutside(event) {
            if (rowActionModal && modalRef.current && !modalRef.current.contains(event.target)) {
                setRowActionModal(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [rowActionModal]);

    const handleReportView = () => {
        const reportObject = currentDataId.id;
        const reportType = currentDataId.type;
        if (reportType === 'smartbin-request' || reportType === 'smartbin-delivered') {
            localStorage.setItem('binreport', JSON.stringify(reportObject));
            navigate('/smartbin-report');
        }
        else if (reportType === 'waste-pickup' || reportType === 'waste-disposed') {
            localStorage.setItem('wastereport', JSON.stringify(reportObject));
            navigate('/waste-reports');
        }
        else if (reportType === 'payment-history' || reportType === 'revenue' || reportType === 'unpaid-bills') {
            localStorage.setItem('paymentHistory', JSON.stringify(reportObject));
            navigate('/payment-report');
        } else {
            showNotification('No preview page available for this report type.', 'error');
        }
        setCurrentDataId({});
        setRowActionModal(false);
    }

    return (

        <div>
            <div className="flex sans h-screen">
                <Sidebar addkey="1" />
                <div className="flex-1 bg-zinc-100 min-h-screen overflow-y-auto">
                    <Topbar />
                    <div className="bg-zinc-100 font-sans">
                        <main className="p-4 md:px-4">

                            <div className=" p-4 md:p-8 font-sans">
                                {notification.visible && (
                                    <div className={`fixed top-5 right-5 z-50 p-4 rounded-md shadow-lg text-white flex items-center space-x-2
          ${notification.type === 'success' ? 'bg-green-700' : 'bg-red-500'}`}
                                    >
                                        {notification.type === 'success' ? <CheckCircleIconSolid className="h-5 w-5" /> : <ExclamationTriangleIconSolid className="h-5 w-5" />}
                                        <span>{notification.message}</span>
                                        <button onClick={() => setNotification({ ...notification, visible: false })} className="ml-auto">
                                            <XMarkIcon className="h-5 w-5" />
                                        </button>
                                    </div>
                                )}

                                <header className="mb-6 flex flex-col sm:flex-row justify-between items-center">
                                    <div>
                                        <h1 className="text-2xl md:text-3xl font-semibold text-zinc-800">Reports</h1>
                                        <p className="text-zinc-500 text-lg font-light">Generate comprehensive reports to view your activities</p>
                                    </div>
                                    {processedReports.length > 0 && (<button
                                        onClick={handleOpenModal}
                                        className="mt-4 sm:mt-0 bg-green-700 hover:bg-green-600 text-white font-semibold py-2 px-4 rounded-lg shadow-md flex items-center transition duration-150 ease-in-out"
                                    >
                                        <PlusIcon className="mr-2 h-5 w-5" />
                                        Generate Report
                                    </button>)}
                                </header>

                                <div className="mb-6   rounded-lg ">
                                    <div className="flex flex-col md:flex-row md:items-center gap-4">
                                        <div className="relative flex-grow md:max-w-xs">
                                            <input
                                                type="text"
                                                placeholder="Search here..."
                                                className="w-full p-2 pl-10 border border-zinc-300  bg-white rounded-lg focus:ring focus:outline-none focus:ring-green-700 focus:border-green-700  "
                                                value={searchTerm}
                                                onChange={(e) => setSearchTerm(e.target.value)}
                                            />
                                            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-zinc-400" />
                                        </div>

                                        <div className="flex items-center text-sm text-zinc-600 md:ml-auto">Filter by:</div>

                                        <div className="relative">
                                            <select
                                                className="w-full md:w-auto p-2 pr-8 border border-zinc-300 text-zinc-700 text-sm rounded-lg appearance-none focus:ring focus:outline-none focus:ring-green-700 focus:border-green-700 bg-white "
                                                value={filterReportType}
                                                onChange={(e) => setFilterReportType(e.target.value)}
                                            >
                                                {/* Label only: not listed as a choice in the dropdown */}
                                                <option value="All" hidden disabled>Report Types</option>
                                                {REPORT_TYPES.map(type => (
                                                    <option key={type.name} value={type.value}>{type.name}</option>
                                                ))}
                                            </select>
                                            <ChevronDownIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-zinc-400 pointer-events-none" />
                                        </div>
                                        {filterReportType !== 'All' && (
                                            <button
                                                type="button"
                                                onClick={() => setFilterReportType('All')}
                                                className="text-zinc-400 hover:text-zinc-600"
                                                title="Clear report type filter"
                                                aria-label="Clear report type filter"
                                            >
                                                <XMarkIcon className="h-4 w-4" />
                                            </button>
                                        )}


                                        <div className="flex items-center gap-2">
                                            <span className="text-xs text-zinc-500 whitespace-nowrap">From:</span>
                                            <input
                                                type="date"
                                                className="w-full md:w-auto p-2 text-sm border border-zinc-300 bg-white rounded-lg focus:ring focus:outline-none focus:ring-green-700 focus:border-green-700 "
                                                value={filterStartDate}
                                                onChange={(e) => setFilterStartDate(e.target.value)}
                                            />
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <span className="text-xs text-zinc-500 whitespace-nowrap">To:</span>
                                            <input
                                                type="date"
                                                className="w-full md:w-auto p-2 text-sm border border-zinc-300 bg-white rounded-lg focus:ring focus:outline-none focus:ring-green-700 focus:border-green-700 "
                                                value={filterEndDate}
                                                onChange={(e) => setFilterEndDate(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="  overflow-x-auto">
                                    <h2 className="text-lg font-semibold text-zinc-700 p-4 ">All Reports</h2>
                                    {isLoading ? (
                                        <SkeletonLoader />
                                    ) : processedReports.length === 0 ? (


                                        <div className="flex flex-col justify-center items-center mt-20">

                                            <div className="max-w-xl w-full flex flex-col items-center justify-center text-center">
                                                <h2 className="text-xl mb-1 sans">No Reports to show</h2>
                                                <p className="text-zinc-400  mt-2 font-light">
                                                    There are no reports to show

                                                </p>

                                                <button
                                                    onClick={handleOpenModal}

                                                    className=" text-zinc-600 pointer lg:w-1/2 rounded-xl text-lg mb-6 flex flex-row items-center font-light justify-center p-3"
                                                >
                                                    <PlusIcon className="mr-2 h-5 w-5" />
                                                    Generate Report
                                                </button>
                                            </div>

                                        </div>
                                    ) : (
                                        <div className='bg-white rounded-2xl p-2 md:p-4'>
                                            <table className="w-full min-w-[700px] bg-white">
                                                <thead className="border-b border-zinc-200">
                                                    <tr>
                                                        <th className="lg:p-6 p-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wider w-12">S/N</th>
                                                        {tableHeaders.map(header => (
                                                            <th
                                                                key={header.key}
                                                                className="lg:p-6 p-3 text-left text-sm font-medium text-zinc-500 uppercase tracking-wider cursor-pointer hover:bg-zinc-50"
                                                                onClick={() => header.key !== 'period' && requestSort(header.key)}
                                                            >
                                                                <div className="flex items-center">
                                                                    {header.label}
                                                                    {header.key !== 'period' && <SortIcon columnKey={header.key} />}
                                                                </div>
                                                            </th>
                                                        ))}
                                                        <th className="lg:p-6 p-3 text-left text-xs font-medium text-zinc-500 uppercase tracking-wider">Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="bg-white divide-y divide-zinc-200">
                                                    {processedReports.map((report, index) => (
                                                        <tr key={report.id || index} className="hover:bg-zinc-50 transition-colors duration-150">
                                                            <td className="lg:p-6 p-3 text-sm text-zinc-500">{(page - 1) * limit + index + 1}.</td>
                                                            <td className="lg:p-6 p-3 text-sm text-zinc-900 whitespace-nowrap">{report.reportTitle}</td>
                                                            <td className="lg:p-6 p-3 text-sm text-zinc-500 whitespace-nowrap">{formatGenerationDate(report.generationDate)}</td>
                                                            <td className="lg:p-6 p-3 text-sm text-zinc-500 whitespace-nowrap">{report.period}</td>
                                                            <td className="lg:p-6 p-3 text-sm text-zinc-500 whitespace-nowrap">
                                                                <span>
                                                                    {report.reportTypeLabel}
                                                                </span>
                                                            </td>
                                                            <td className="lg:p-6 p-3 text-sm text-zinc-500 whitespace-nowrap">
                                                                <button
                                                                    onMouseDown={(e) => e.stopPropagation()}
                                                                    onClick={(e) => handleRowAction(e, report.id, report.reportType)}
                                                                    type="button"
                                                                    className="p-1 text-zinc-500 hover:text-zinc-700"
                                                                >
                                                                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                                                                        <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z"></path>
                                                                    </svg>
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                            {totalPages > 1 && (
                                                <div className="flex justify-between items-center p-4 border-t border-zinc-100">
                                                    <div className="text-sm text-zinc-600">
                                                        Page <span className="font-semibold text-zinc-800">{page}</span> of <span className="font-semibold text-zinc-800">{totalPages}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                                                            disabled={page === 1 || isLoading}
                                                            className="p-2 rounded-md hover:bg-zinc-100 border border-zinc-300 bg-white disabled:opacity-50 disabled:cursor-not-allowed transition"
                                                        >
                                                            <ChevronLeftIcon className="h-5 w-5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                                            disabled={page === totalPages || isLoading}
                                                            className="p-2 rounded-md bg-green-700 text-white hover:bg-green-800 disabled:opacity-50 disabled:cursor-not-allowed transition"
                                                        >
                                                            <ChevronRightIcon className="h-5 w-5" />
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {rowActionModal && createPortal(
                                    <div
                                        ref={modalRef}
                                        className="fixed z-50 bg-white border border-zinc-200 rounded-xl shadow-xl py-2 px-1"
                                        style={{ top: menuPosition.top, left: menuPosition.left, minWidth: 160 }}
                                    >
                                        <button
                                            type="button"
                                            onClick={handleReportView}
                                            className="w-full text-left px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-50 rounded-lg cursor-pointer font-medium"
                                        >
                                            View
                                        </button>
                                    </div>,
                                    document.body
                                )}

                                {isModalOpen && (
                                    <div className="fixed inset-0 bg-black/30 flex items-center justify-center p-4 z-40 transition-opacity duration-300 ease-in-out">
                                        <div className="bg-white rounded-2xl shadow-xl px-8 py-12 w-full max-w-xl max-h-[90vh] overflow-y-auto">
                                            <div className="flex justify-between items-center mb-10 ">
                                                <h3 className="text-2xl font-semibold text-zinc-800">Generate Report</h3>
                                                <button onClick={handleCloseModal} className="text-zinc-400 hover:text-zinc-600">
                                                    <XMarkIcon className="h-6 w-6" />
                                                </button>
                                            </div>
                                            <form onSubmit={handleGenerateReportSubmit}>
                                                <div className="mb-4">
                                                    <label htmlFor="reportName" className="block text-sm font-medium text-zinc-700 mb-1">Report name</label>
                                                    <input
                                                        type="text"
                                                        id="reportName"
                                                        value={newReportName}
                                                        onChange={(e) => setNewReportName(e.target.value)}
                                                        placeholder="My Custom Report"
                                                        className="w-full lg:p-4 p-2 border border-zinc-300 rounded-2xl focus:ring focus:outline-none focus:ring-green-700 focus:border-green-700"
                                                        required
                                                    />
                                                </div>
                                                <div className="mb-4">
                                                    <label htmlFor="reportType" className="block text-sm font-medium text-zinc-700 mb-1">Report type</label>
                                                    <div className="relative">
                                                        <div className="relative inline-block w-full">
                                                            <button
                                                                type="button"
                                                                className={`w-full lg:p-4 p-2 pr-8 border border-zinc-300 rounded-2xl appearance-none focus:ring focus:outline-none focus:ring-green-700 focus:border-green-700 bg-white text-left flex justify-between items-center ${!newReportType ? 'text-zinc-400' : 'text-zinc-900'
                                                                    }`}
                                                                onClick={() => setIsOpen(!isOpen)}
                                                                aria-haspopup="listbox"
                                                                aria-expanded={isOpen}
                                                            >
                                                                {newReportType !== '' ? newReportType : "Select report type"}
                                                                <ChevronDownIcon className={`h-4 w-4 text-zinc-400 transform ${isOpen ? 'rotate-180' : ''}`} />
                                                            </button>

                                                            {isOpen && (
                                                                <ul
                                                                    className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none"
                                                                    role="listbox"
                                                                    tabIndex={-1}
                                                                >

                                                                    {REPORT_TYPES.map((type) => (
                                                                        <li
                                                                            key={type.name}
                                                                            className="text-zinc-900 cursor-default select-none relative py-2 pl-3 pr-9 hover:bg-zinc-50"
                                                                            role="option"
                                                                            onClick={() => {
                                                                                setNewReportType(type.name);
                                                                                setIsOpen(false);
                                                                            }}
                                                                        >
                                                                            <span className="block truncate">{type.name}</span>
                                                                            {newReportType === type.name && (
                                                                                <span className="absolute inset-y-0 right-0 flex items-center pr-4 text-green-600">
                                                                                    <CheckIcon className="h-5 w-5" />
                                                                                </span>
                                                                            )}
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="mb-4">
                                                    <label htmlFor="reportLga" className="block text-sm font-medium text-zinc-700 mb-1">LGA</label>
                                                    <div className="relative">
                                                        <select
                                                            id="reportLga"
                                                            value={newReportLga}
                                                            onChange={(e) => setNewReportLga(e.target.value)}
                                                            className={`w-full lg:p-4 p-2 pr-8 border border-zinc-300 rounded-2xl appearance-none bg-white focus:ring focus:outline-none focus:ring-green-700 focus:border-green-700 ${!newReportLga ? 'text-zinc-400' : 'text-zinc-900'}`}
                                                        >
                                                            <option value="">All LGAs</option>
                                                            {lgaOptions.map((lga) => (
                                                                <option key={lga} value={lga} className="text-zinc-900">{lga}</option>
                                                            ))}
                                                        </select>
                                                        <ChevronDownIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-zinc-400 pointer-events-none" />
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-1 gap-4 mb-6">
                                                    <div>
                                                        <label htmlFor="startDate" className="block text-sm font-medium text-zinc-700 mb-1">Start Date</label>
                                                        <input
                                                            type="date"
                                                            id="startDate"
                                                            value={newReportStartDate}
                                                            onChange={(e) => setNewReportStartDate(e.target.value)}
                                                            className="w-full lg:p-4 p-2 border border-zinc-300 rounded-2xl focus:ring focus:outline-none focus:ring-green-700 focus:border-green-700"
                                                            required
                                                        />
                                                    </div>
                                                    <div>
                                                        <label htmlFor="endDate" className="block text-sm font-medium text-zinc-700 mb-1">End Date</label>
                                                        <input
                                                            type="date"
                                                            id="endDate"
                                                            value={newReportEndDate}
                                                            onChange={(e) => setNewReportEndDate(e.target.value)}
                                                            className="w-full lg:p-4 p-2 border border-zinc-300 rounded-2xl focus:ring focus:outline-none focus:ring-green-700 focus:border-green-700"
                                                            required
                                                        />
                                                    </div>
                                                </div>
                                                <div className="flex justify-end">

                                                    <button
                                                        type="submit"
                                                        className="bg-green-700 hover:bg-green-600 text-white text-lg p-4 w-full  rounded-lg shadow-md flex items-center justify-center transition duration-150 ease-in-out disabled:opacity-50 disabled:cursor-not-allowed min-w-[150px]"
                                                        disabled={isGeneratingReport}
                                                    >
                                                        {isGeneratingReport ? (
                                                            <>
                                                                <LoadingSpinnerIcon className="h-5 w-5 mr-2" />
                                                                Generating...
                                                            </>
                                                        ) : (
                                                            'Generate report'
                                                        )}
                                                    </button>
                                                </div>
                                            </form>
                                        </div>
                                    </div>
                                )}

                            </div>



                        </main>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ReportsPage;
