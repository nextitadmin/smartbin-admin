import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckIcon, OrderIcon } from '../icons';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import api from '../../api/apiConfig';

const SmartbinProgress = ({ orderData, onClose }) => {
    const navigate = useNavigate();
    const { orderId } = useParams();
    const [tracker, setTracker] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // Default order data if none provided
    const defaultOrderData = {
        orderId: '#31BU1908',
        customer: 'Adedayo Kunle',
        dateProcessed: '23rd July 2025',
        destination: '13, Johnson Cole Avenue, Iyana Ipaja',
        status: 'pending'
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
            const emailMatch = name.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
            if (emailMatch) {
                if (!email || email.toLowerCase() === 'n/a') {
                    email = emailMatch[1];
                }
                name = name.replace(emailMatch[0], '').replace(/\s{2,}/g, ' ').trim();
            }
        }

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

    const formatDateTime = (isoString) => {
        try {
            const d = new Date(isoString);
            if (isNaN(d.getTime())) return 'N/A';
            return d.toLocaleString(undefined, {
                year: 'numeric', month: 'short', day: '2-digit',
                hour: '2-digit', minute: '2-digit'
            });
        } catch {
            return 'N/A';
        }
    };

    const generateTimeline = (timelineArray, source = {}) => {
        if (!Array.isArray(timelineArray) || timelineArray.length === 0) {
            // Milestone fallback if applicationHistory is empty
            const milestones = [];
            if (source.datePending || source.createdAt) {
                milestones.push({
                    timestamp: source.datePending || source.createdAt,
                    status: 'pending',
                    description: 'Application successful awaiting approval'
                });
            }
            if (source.dateAddedToInventory) {
                milestones.push({
                    timestamp: source.dateAddedToInventory,
                    status: 'inventory',
                    description: 'Smart bin added to inventory'
                });
            }
            if (source.dateAssigned) {
                milestones.push({
                    timestamp: source.dateAssigned,
                    status: 'assigned',
                    description: 'Assigned for delivery'
                });
            }
            if (source.dateDelivered) {
                milestones.push({
                    timestamp: source.dateDelivered,
                    status: 'delivered',
                    description: 'Smart bin delivered to customer'
                });
            }
            if (source.dateActivated) {
                milestones.push({
                    timestamp: source.dateActivated,
                    status: 'activated',
                    description: 'Smart bin activated'
                });
            }
            if (milestones.length > 0) {
                return milestones.map((item, index) => ({
                    id: `${item.timestamp}-${index}`,
                    date: formatDateTime(item.timestamp),
                    description: item.description,
                    status: item.status,
                    isActive: index === 0
                }));
            }
            return [];
        }

        return timelineArray.map((item, index) => {
            const st = item.status || (index === 0 ? (source.status || 'Pending') : 'Update');
            const desc = item.description || (
                String(st).toLowerCase() === 'pending'
                    ? 'Application successful awaiting approval'
                    : String(st).toLowerCase() === 'approved'
                    ? 'Application approved'
                    : String(st).toLowerCase() === 'inventory'
                    ? 'Added to inventory'
                    : String(st).toLowerCase() === 'assigned'
                    ? 'Assigned for delivery'
                    : String(st).toLowerCase() === 'delivered'
                    ? 'Smart bin delivered successfully'
                    : String(st).toLowerCase() === 'activated'
                    ? 'Smart bin activated'
                    : 'Application progress updated'
            );
            return {
                id: `${item.timestamp || index}-${index}`,
                date: formatDateTime(item.timestamp),
                description: desc,
                status: st,
                isActive: index === 0
            };
        });
    };

    const statusColor = (status) => {
        const s = String(status || '').toLowerCase();
        switch (s) {
            case 'pending':
                return 'border-gray-400 text-gray-800 bg-gray-50';
            case 'approved':
                return 'border-blue-400 text-blue-800 bg-blue-50';
            case 'inventory':
                return 'border-blue-400 text-blue-800 bg-blue-50';
            case 'scheduledfordelivery':
            case 'scheduled for delivery':
                return 'border-purple-400 text-purple-800 bg-purple-50';
            case 'delivered':
                return 'border-green-400 text-green-800 bg-green-50';
            case 'rejected':
                return 'border-red-400 text-red-800 bg-red-50';
            case 'activated':
                return 'border-orange-400 text-orange-800 bg-orange-50';
            default:
                return 'border-gray-400 text-gray-800 bg-gray-50';
        }
    };

    const StatusBadge = ({ status }) => {
        return (
            <span className={` inline-flex px-2 py-1 text-xs font-semibold rounded-full border ${statusColor(status)}`}>
                {status}
            </span>
        );
    };

    useEffect(() => {
        const id = orderData?.id || orderId;
        if (!id) return;
        let isMounted = true;
        const fetchTracker = async () => {
            setLoading(true);
            setError(null);
            try {
                const response = await api.get(`lawma/smartbins/${id}/tracker`);
                if (!isMounted) return;
                const trackerPayload = response?.data?.data ?? response?.data ?? {};
                setTracker(trackerPayload);
            } catch (e) {
                if (!isMounted) return;
                setError('Failed to load tracker');
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        fetchTracker();
        return () => { isMounted = false; };
    }, [orderData?.id, orderId]);

    const order = useMemo(() => {
        const source = (tracker && Object.keys(tracker).length > 0) ? tracker : (orderData || {});

        const rawCustCandidate = source.customerName || source.name || source.receiverName || orderData?.name || '';
        const existingCustEmail = source.email || orderData?.email || '';
        const { name: customerVal, email: resolvedEmail } = parseNameAndEmail(rawCustCandidate, existingCustEmail);

        const orderIdVal = source.id || source.orderId || orderData?.orderId || orderData?.id || (orderId ? orderId : defaultOrderData.orderId);

        const rawDate =
            source.createdAt ||
            source.datePending ||
            source.dateProcessed ||
            source.date ||
            source.processedDate ||
            orderData?.dateProcessed ||
            orderData?.date;

        const destVal =
            source.address ||
            source.destination ||
            orderData?.destination ||
            orderData?.address ||
            defaultOrderData.destination;

        const rawHistory =
            (Array.isArray(source.applicationHistory) && source.applicationHistory.length > 0 && source.applicationHistory) ||
            (Array.isArray(source.timeline) && source.timeline.length > 0 && source.timeline) ||
            [];

        return {
            orderId: orderIdVal ? (String(orderIdVal).startsWith('#') ? orderIdVal : `#${orderIdVal}`) : defaultOrderData.orderId,
            customer: customerVal !== 'N/A' ? customerVal : defaultOrderData.customer,
            customerType: source.customerType || orderData?.customerType || 'Resident',
            email: resolvedEmail !== 'N/A' ? resolvedEmail : null,
            phone: source.phoneNumber || source.phone || orderData?.phone || null,
            status: source.status || orderData?.status || 'pending',
            binType: source.binType || orderData?.binType || 'smart',
            quantity: source.quantity || orderData?.quantity || 1,
            dateProcessed: rawDate ? formatDateTime(rawDate) : defaultOrderData.dateProcessed,
            destination: destVal,
            timeline: generateTimeline(rawHistory, source)
        };
    }, [tracker, orderData, orderId]);

    return (
        <div>
            <div className="flex sans h-screen">
                <Sidebar addkey="1" />
                <div className="flex-1 bg-zinc-100 min-h-screen overflow-y-auto">
                    <Topbar />
                    <div className="bg-zinc-100 font-sans">
                        <main className="p-4 md:px-4">
                            <div className="p-4 md:p-8 font-sans">
                                {/* Back button */}
                                <div className="mb-6">
                                    <div className='flex items-center gap-3 sm:gap-5'>
                                        <div className='items-center flex'>
                                            <span
                                                onClick={onClose}
                                                className="group cursor-pointer"
                                            >
                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="group-hover:text-green-700 transition-colors">
                                                    <path d="M19 12H5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                    <path d="M12 19L5 12L12 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                </svg>
                                            </span>
                                        </div>
                                        <div>
                                            <h1 className="text-lg sm:text-xl font-semibold text-zinc-800">
                                                Smart Bin
                                            </h1>
                                            <p className="text-zinc-500 text-sm font-light">
                                                Track smart bin status
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className='lg:px-64'>

                                {/* Order Details Card */}
                                <div className="bg-white rounded-xl shadow-sm p-6 mb-8 w-full lg:w-2/3 mx-auto">
                                    <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
                                        <div className="flex items-start space-x-4 flex-1 min-w-0">
                                            {/* Smart Bin Icon */}
                                            <div className="space-y-3 flex-1 min-w-0">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="w-12 h-12 flex items-center justify-center flex-shrink-0 bg-zinc-50 rounded-lg">
                                                        <OrderIcon className="w-6 h-6 text-gray-600" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="text-xs text-gray-500 uppercase tracking-wider">Order ID</div>
                                                        <div className="text-base font-semibold text-gray-900 break-words">{order.orderId}</div>
                                                    </div>
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-xs text-gray-500 uppercase tracking-wider">Customer</div>
                                                    <div className="text-base font-semibold text-gray-900 break-words">{order.customer}</div>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        {order.customerType && (
                                                            <span className="inline-block px-2 py-0.5 text-xs font-semibold rounded-full bg-zinc-100 text-zinc-700">
                                                                {order.customerType}
                                                            </span>
                                                        )}
                                                        <StatusBadge status={order.status} />
                                                    </div>
                                                </div>
                                                {order.phone && (
                                                    <div className="min-w-0">
                                                        <div className="text-xs text-gray-500 uppercase tracking-wider">Phone</div>
                                                        <div className="text-sm text-gray-800 break-words">{order.phone}</div>
                                                    </div>
                                                )}
                                                {order.email && (
                                                    <div className="min-w-0">
                                                        <div className="text-xs text-gray-500 uppercase tracking-wider">Email</div>
                                                        <div className="text-sm text-gray-800 break-words">{order.email}</div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="text-start flex-1 min-w-0 space-y-3">
                                            <div>
                                                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Date Processed</div>
                                                <div className="text-base font-medium text-gray-900">{order.dateProcessed}</div>
                                            </div>
                                            <div>
                                                <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Destination</div>
                                                <div className="text-base text-gray-900 break-words">{order.destination}</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Timeline */}
                                <div>
                                    {loading && (
                                        <div className="text-sm text-zinc-500 mb-4">Loading tracker...</div>
                                    )}
                                    {error && (
                                        <div className="text-sm text-red-600 mb-4">{error}</div>
                                    )}
                                    {order.timeline.map((item, index) => (
                                        <div key={item.id} className="flex items-center gap-5 relative mb-6">
                                            <div className="relative flex flex-col items-center">
                                                <button className="z-10"><CheckIcon className="h-4 w-4 text-white bg-green-700 p-0.5" /></button>
                                                {/* Vertical line connecting to next item */}
                                                {index < order.timeline.length - 1 && (
                                                    <div className="absolute top-7 left-1/2 transform -translate-x-1/2 w-0.5 h-22 bg-gray-300"></div>
                                                )}
                                            </div>
                                            <div className="relative w-full">
                                                {/* Timeline Item */}
                                                <div className={`bg-white rounded-3xl shadow-sm p-6 ${item.isActive ? 'border-2 border-green-500' : ''}`}>
                                                    <div className="flex items-start space-x-4">
                                                        {/* Content */}
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
                                                                <div className="flex-1">
                                                                    <div className="flex items-center justify-between mb-2 gap-2">
                                                                        <div className="text-sm text-gray-900 font-semibold mb-1">{item.date}</div>
                                                                        <div className="sm:mt-0 sm:ml-4">
                                                                            <span className={`${item.statusColor}`}>
                                                                                <StatusBadge status={item.status} />
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                    <div className="text-sm text-gray-500">{item.description}</div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                </div>
            
                            </div>
                        </main>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SmartbinProgress;