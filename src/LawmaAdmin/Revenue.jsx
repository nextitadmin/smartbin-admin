import React, { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import Sidebar from '../components/LawmaAdmin/Sidebar';
import Topbar from '../components/LawmaAdmin/Topbar';
import PaymentTable from '../components/LawmaAdmin/PaymentTable';
import api from '../api/apiConfig';
// import { useNavigate } from 'react-router-dom';

const initialChartData = [
    { name: 'Jan', revenue: 0 },
    { name: 'Feb', revenue: 0 },
    { name: 'Mar', revenue: 0 },
    { name: 'Apr', revenue: 0 },
    { name: 'May', revenue: 0 },
    { name: 'Jun', revenue: 0 },
    { name: 'Jul', revenue: 0 },
    { name: 'Aug', revenue: 0 },
    { name: 'Sep', revenue: 0 },
    { name: 'Oct', revenue: 0 },
    { name: 'Nov', revenue: 0 },
    { name: 'Dec', revenue: 0 },
];

// Map one row of GET /lawma/superadmins/payment-details onto the PaymentTable columns
const normalizePaymentStatus = (raw) => {
    const value = String(raw || '').toLowerCase();
    if (/(success|paid|complete|approved)/.test(value)) return 'Successful';
    if (/(fail|declin|cancel|reject|revers)/.test(value)) return 'Failed';
    if (/(pend|process|initiat|await)/.test(value)) return 'Pending';
    return raw ? String(raw).charAt(0).toUpperCase() + String(raw).slice(1) : 'Pending';
};

const toPaymentRow = (item, index) => {
    const rawDate = item.date || item.paymentDate || item.transactionDate || item.paidAt || item.createdAt;
    const date = rawDate && !isNaN(new Date(rawDate).getTime()) ? rawDate : null;
    return {
        s_n: index + 1,
        paymentId: item.paymentId || item.reference || item.transactionId || item.transactionReference || item.paymentReference || item._id || item.id || '—',
        revenueSource: item.revenueSource || item.source || item.paymentType || item.purpose || item.type || item.description || '—',
        amount: Number(item.amount ?? item.totalAmount ?? item.amountPaid ?? 0),
        date: date || new Date().toISOString(),
        paymentMethod: item.paymentMethod || item.method || item.channel || item.paymentChannel || '—',
        status: normalizePaymentStatus(item.status || item.paymentStatus || item.transactionStatus),
    };
};

const extractPayments = (response) => {
    const body = response?.data;
    const inner = body?.data && !Array.isArray(body.data) ? body.data : {};
    return [
        body?.payments, inner?.payments, body?.paymentDetails, inner?.paymentDetails,
        body?.transactions, inner?.transactions, body?.records, inner?.records,
        inner?.data, body?.data, body,
    ].find(Array.isArray) || [];
};

const emptyStats = {
    totalAmountGenerated: 0,
    smartBin: { amount: 0, transactions: 0 },
    wasteDisposal: { amount: 0, transactions: 0 },
    chartTotalRevenue: 0,
    growthPercentage: 0,
    comparisonText: 'vs Last Year',
};

const formatNaira = (value, fractionDigits = 0) =>
    new Intl.NumberFormat('en-NG', { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits }).format(Number(value) || 0);

// --- SVG ICONS (Heroicons) ---
const ChevronDownIcon = ({ className = "w-5 h-5" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className={className}>
        <path fillRule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
    </svg>
);


// --- REUSABLE HELPER COMPONENTS ---

// Custom Tooltip for Recharts
const CustomTooltip = ({ active, payload, label, year }) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-zinc-800 text-white p-3 rounded-md">
                <p className="text-sm font-bold">{`${new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0 }).format(payload[0].value)}`}</p>
                <p className="text-xs">{`${label} ${year}`}</p>
            </div>
        );
    }
    return null;
};


// --- UI COMPONENTS ---

const Header = () => (
    <header>
        <h1 className="text-2xl font-bold text-zinc-800">Revenue overview</h1>
        <p className="text-zinc-500 mt-1">Track your review here</p>
    </header>
);

const StatCards = ({ stats, loading }) => (
    <div className="flex flex-col lg:flex-row gap-6 mt-6">
        {/* Main Stat Card */}
        <div className="flex-1 bg-green-600 rounded-xl p-6 text-white" style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`
        }}>
            <p className="text-sm">Total amount generated overtime</p>
            <p className="text-4xl font-bold mt-2">{loading ? '…' : `₦ ${formatNaira(stats.totalAmountGenerated)}`}</p>
        </div>
        {/* Sub Stat Cards */}
        <div className="flex-1 bg-white rounded-xl border border-zinc-200 p-6 flex flex-col justify-center gap-4">
            <div className="flex justify-between items-center">
                <div>
                    <p className="text-zinc-500 text-sm">Smart Bin Application</p>
                    <p className="text-zinc-800 font-bold text-lg">₦{formatNaira(stats.smartBin.amount)}</p>
                </div>
                <p className="text-zinc-500 text-sm">{formatNaira(stats.smartBin.transactions)} transactions</p>
            </div>
            <div className="border-t border-zinc-200"></div>
            <div className="flex justify-between items-center">
                <div>
                    <p className="text-zinc-500 text-sm">Waste Disposal</p>
                    <p className="text-zinc-800 font-bold text-lg">₦{formatNaira(stats.wasteDisposal.amount)}</p>
                </div>
                <p className="text-zinc-500 text-sm">{formatNaira(stats.wasteDisposal.transactions)} transactions</p>
            </div>
        </div>
    </div>
);

const RevenueChart = ({ chartData, stats, year, onYearChange }) => (
    <div className="mt-6 bg-white rounded-xl border border-zinc-200 p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center">
            <div>
                <p className="text-zinc-500 text-sm">Total revenue</p>
                <div className="flex items-end gap-3">
                    <p className="text-3xl font-bold text-zinc-800">₦ {formatNaira(stats.chartTotalRevenue, 2)}</p>
                    {stats.growthPercentage !== 0 && (
                        <p className={`text-sm font-medium mb-1 ${stats.growthPercentage > 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {stats.growthPercentage > 0 ? '+' : ''}{stats.growthPercentage}% {stats.comparisonText}
                        </p>
                    )}
                </div>
            </div>
            <div className="mt-4 sm:mt-0">
                <div className="relative">
                    <select
                        value={year}
                        onChange={(e) => onYearChange(Number(e.target.value))}
                        className="appearance-none text-sm text-zinc-700 bg-white border border-zinc-300 rounded-md pl-3 pr-8 py-1.5 focus:outline-none focus:ring-2 focus:ring-green-600"
                    >
                        <option value={new Date().getFullYear()}>This year</option>
                        <option value={new Date().getFullYear() - 1}>Last year</option>
                    </select>
                    <ChevronDownIcon className="w-4 h-4 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-500" />
                </div>
            </div>
        </div>
        <div className="w-full h-72 mt-6">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#71717a', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(value) => `${value / 1000000}`} tick={{ fill: '#71717a', fontSize: 12 }} axisLine={false} tickLine={false} label={{ value: 'Millions', angle: -90, position: 'insideLeft', fill: '#71717a', fontSize: 12 }} />
                    <Tooltip content={<CustomTooltip year={year} />} cursor={{ stroke: '#fb923c', strokeWidth: 2, strokeDasharray: '3 3' }} />
                    <Line type="monotone" dataKey="revenue" stroke="#f97316" strokeWidth={2} dot={{ r: 4, fill: '#f97316' }} activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2, fill: '#f97316' }} />
                </LineChart>
            </ResponsiveContainer>
        </div>
    </div>
);


// --- MAIN APP COMPONENT ---
export default function Revenue() {
    // const navigate = useNavigate();
    const [year, setYear] = useState(() => new Date().getFullYear());
    const [stats, setStats] = useState(emptyStats);
    const [chartData, setChartData] = useState(initialChartData);
    const [loading, setLoading] = useState(true);
    const [payments, setPayments] = useState([]);

    // GET /lawma/superadmins/payment-details: latest payments for the table preview
    useEffect(() => {
        let active = true;
        api.get('/lawma/superadmins/payment-details', { params: { page: 1, limit: 10 } })
            .then((response) => {
                if (active) setPayments(extractPayments(response).map(toPaymentRow));
            })
            .catch((error) => {
                console.error('Error fetching payment details:', error);
                if (active) setPayments([]);
            });
        return () => { active = false; };
    }, []);

    // GET /lawma/superadmins/revenue-analysis?year=
    useEffect(() => {
        let active = true;
        const fetchRevenue = async () => {
            setLoading(true);
            try {
                const response = await api.get('/lawma/superadmins/revenue-analysis', {
                    params: { year, page: 1, limit: 10 },
                });
                if (!active) return;
                const payload = response?.data?.data ?? response?.data ?? {};

                setStats({
                    totalAmountGenerated: Number(payload.totalAmountGeneratedOvertime ?? 0),
                    smartBin: {
                        amount: Number(payload.smartBinSuppliers?.revenue ?? 0),
                        transactions: Number(payload.smartBinSuppliers?.totalTransactions ?? 0),
                    },
                    wasteDisposal: {
                        amount: Number(payload.pspCompanies?.revenue ?? 0),
                        transactions: Number(payload.pspCompanies?.totalTransactions ?? 0),
                    },
                    chartTotalRevenue: Number(payload.totalRevenue?.amount ?? 0),
                    growthPercentage: Number(payload.totalRevenue?.percentageChange ?? 0),
                    comparisonText: payload.totalRevenue?.comparisonText ?? 'vs Last Year',
                });

                const breakdown = payload.totalRevenue?.monthlyBreakdown;
                setChartData(
                    Array.isArray(breakdown) && breakdown.length > 0
                        ? breakdown.map((item) => ({ name: item.month, revenue: Number(item.total ?? 0) }))
                        : initialChartData
                );
            } catch (error) {
                console.error('Error fetching revenue analysis:', error);
                if (!active) return;
                setStats(emptyStats);
                setChartData(initialChartData);
            } finally {
                if (active) setLoading(false);
            }
        };
        fetchRevenue();
        return () => { active = false; };
    }, [year]);

    // const handleViewAllPayments = () => {
    //     navigate('/all-payments');
    // };

    return (
        <div className="flex min-h-screen bg-zinc-50">
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <Topbar />
                <main className="bg-zinc-100 min-h-screen w-full p-4 sm:p-6 lg:p-8">
                    <div className=" mx-auto">
                        <Header />
                        <StatCards stats={stats} loading={loading} />
                        <RevenueChart chartData={chartData} stats={stats} year={year} onYearChange={setYear} />
                        <PaymentTable initialPaymentDetails={payments} />
                    </div>
                </main>
            </div>
        </div>
    );
}
