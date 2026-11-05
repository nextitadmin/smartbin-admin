import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import Sidebar from '../SuperAdmin/Sidebar';
import Topbar from '../SuperAdmin/Topbar';
import api from '../../api/apiConfig';


// Helper function to convert number to words (Nigerian Naira)
const numberToWordsNaira = (num) => {
    if (num === null || num === undefined) return '';
    if (num === 0) return 'Zero Naira Only';

    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
    const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const thousands = ['', 'Thousand', 'Million', 'Billion'];

    let word = '';

    const toWords = (n) => {
        if (n === 0) return '';
        if (n < 10) return ones[n] + ' ';
        if (n < 20) return teens[n - 10] + ' ';
        if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + ones[n % 10] : '') + ' ';
        if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' ' + toWords(n % 100, '') : '') + ' ';
        return '';
    };

    let i = 0;
    let number = Math.floor(Math.abs(num));
    while (number > 0) {
        if (number % 1000 !== 0) {
            word = toWords(number % 1000, '') + thousands[i] + (i > 0 ? ' ' : '') + word;
        }
        number = Math.floor(number / 1000);
        i++;
    }

    return word.trim() + ' Naira Only';
};

const formatDateSafe = (dateVal) => {
    if (!dateVal) return "N/A";
    try {
        const d = new Date(dateVal);
        if (isNaN(d.getTime())) return "N/A";
        return d.toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });
    } catch {
        return "N/A";
    }
};

const getDueDateSafe = (dueDateVal, issueDateVal) => {
    if (dueDateVal) {
        const res = formatDateSafe(dueDateVal);
        if (res !== "N/A") return res;
    }
    if (issueDateVal) {
        try {
            const d = new Date(issueDateVal);
            if (!isNaN(d.getTime())) {
                const due = new Date(d.getTime() + 15 * 24 * 60 * 60 * 1000);
                return formatDateSafe(due);
            }
        } catch {
            // fallback
        }
    }
    return "N/A";
};

const BillsReceipt = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const params = useParams();
    const [searchParams] = useSearchParams();

    const [receiptData, setReceiptData] = useState({});
    const [loading, setLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState(null);

    const fetchData = async () => {
        setLoading(true);
        setErrorMessage(null);

        const locationState = location.state || {};
        const paramBillId = params.billId;
        const queryBillId = searchParams.get('billId');
        const stateBillId = locationState.billId || locationState.id;
        const localBillId = localStorage.getItem('billId');
        const localPaymentId = localStorage.getItem('paymentId');
        const paymentDataString = localStorage.getItem('paymentData');

        const activeBillId = paramBillId || queryBillId || stateBillId || localBillId || localPaymentId;
        console.log('Resolving pending bill for billId:', activeBillId);

        let apiData = null;

        // 1. Try to fetch from backend: GET /api/v1/lawma/reconciliation/pending-bills/{billId}
        if (activeBillId) {
            try {
                const rawId = String(activeBillId).trim();
                let res;
                try {
                    res = await api.get(`/lawma/reconciliation/pending-bills/${encodeURIComponent(rawId)}`);
                } catch (firstErr) {
                    // If rawId has leading '#', also try stripped
                    if (rawId.startsWith('#')) {
                        const stripped = rawId.replace(/^#+/, '');
                        res = await api.get(`/lawma/reconciliation/pending-bills/${encodeURIComponent(stripped)}`);
                    } else {
                        throw firstErr;
                    }
                }

                if (res && res.data) {
                    apiData = res.data.data ?? res.data;
                    console.log('Successfully fetched bill from GET /lawma/reconciliation/pending-bills/{billId}:', apiData);
                }
            } catch (apiErr) {
                console.warn(`Could not load pending bill from API for ${activeBillId}:`, apiErr?.response?.data || apiErr.message);
            }
        }

        try {
            let parsedReceipt;

            if (apiData) {
                // Map API response
                const rawAmount = apiData.amount ?? apiData.totalAmount ?? apiData.total ?? apiData.billAmount ?? 0;
                const parsedAmount = parseFloat(rawAmount) || 0;

                let items = [];
                if (Array.isArray(apiData.paymentItems) && apiData.paymentItems.length > 0) {
                    items = apiData.paymentItems.map((item, idx) => ({
                        description: item.description || item.service || item.name || `Item ${idx + 1}`,
                        amount: parseFloat(item.amount ?? item.price ?? 0) || 0,
                    }));
                } else if (Array.isArray(apiData.items) && apiData.items.length > 0) {
                    items = apiData.items.map((item, idx) => ({
                        description: item.description || item.service || item.name || `Item ${idx + 1}`,
                        amount: parseFloat(item.amount ?? item.price ?? 0) || 0,
                    }));
                } else {
                    const serviceDesc = apiData.service || apiData.serviceType || apiData.description || apiData.type || "Waste Bin Disposal & Collection";
                    items = [{ description: serviceDesc, amount: parsedAmount }];
                }

                const totalAmount = items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0) || parsedAmount;

                const recipientName =
                    apiData.recipientName ||
                    apiData.customerName ||
                    apiData.name ||
                    apiData.payerName ||
                    (apiData.user ? `${apiData.user.firstName || ''} ${apiData.user.lastName || ''}`.trim() : null) ||
                    apiData.customer ||
                    "Customer";

                const billRef =
                    apiData.billRef ||
                    apiData.transactionRef ||
                    apiData.billNumber ||
                    apiData.billId ||
                    apiData.id ||
                    activeBillId ||
                    "N/A";

                const payerId =
                    apiData.payerId ||
                    apiData.customerId ||
                    apiData.payId ||
                    apiData.user?.payerId ||
                    apiData.paymentId ||
                    billRef;

                const phoneNumber =
                    apiData.phoneNumber ||
                    apiData.phone ||
                    apiData.user?.phone ||
                    apiData.user?.phoneNumber ||
                    "";

                const address =
                    apiData.address ||
                    apiData.user?.address ||
                    apiData.lga ||
                    "";

                const transactionDate =
                    apiData.transactionDate ||
                    apiData.date ||
                    apiData.createdAt ||
                    apiData.billDate ||
                    new Date().toISOString();

                const dueDate =
                    apiData.dueDate ||
                    apiData.due_date ||
                    null;

                const status = apiData.status || "Pending";

                parsedReceipt = {
                    recipientName,
                    transactionId: billRef,
                    paymentId: payerId,
                    transactionRef: billRef,
                    phoneNumber,
                    transactionDate,
                    dueDate,
                    paymentItems: items,
                    currencySymbol: apiData.currencySymbol || "₦",
                    amountInWords: apiData.amountInWords || numberToWordsNaira(totalAmount),
                    address,
                    paymentMethod: apiData.paymentMethod || "Pending Payment",
                    status,
                };
            } else if (locationState.billData || locationState.paymentData || paymentDataString) {
                // Fallback to location state or localStorage
                const parsedData = locationState.billData || locationState.paymentData || (paymentDataString ? JSON.parse(paymentDataString) : {});
                console.log('Falling back to local bill data:', parsedData);

                const totalAmount = parsedData.paymentItems && parsedData.paymentItems.length > 0
                    ? parsedData.paymentItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
                    : parseFloat(parsedData.amount) || 0;

                parsedReceipt = {
                    recipientName: parsedData.recipientName || parsedData.name || "N/A",
                    transactionId: parsedData.transactionId || parsedData.billId || (activeBillId ? `TXN-${activeBillId}` : "N/A"),
                    paymentId: parsedData.paymentId || parsedData.payerId || activeBillId || "N/A",
                    transactionRef: parsedData.transactionRef || parsedData.billId || (activeBillId ? `REF-${activeBillId}` : "N/A"),
                    phoneNumber: parsedData.phoneNumber || parsedData.phone || "",
                    transactionDate: parsedData.transactionDate || parsedData.date || new Date().toISOString(),
                    dueDate: parsedData.dueDate || null,
                    paymentItems: parsedData.paymentItems || (totalAmount > 0 ? [{ description: parsedData.service || "Payment for services", amount: totalAmount }] : []),
                    currencySymbol: parsedData.currencySymbol || "₦",
                    amountInWords: parsedData.amountInWords || numberToWordsNaira(totalAmount),
                    address: parsedData.address || "",
                    paymentMethod: parsedData.paymentMethod || "Pending Payment",
                    status: parsedData.status || "Pending",
                };
            } else {
                throw new Error("No bill ID or bill data found.");
            }

            setReceiptData(parsedReceipt);
        } catch (error) {
            console.error("Error setting bill receipt data:", error);
            setErrorMessage(error.message || "Failed to load pending bill receipt.");
            setReceiptData({});
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [params.billId, searchParams.get('billId')]);

    const receiptRef = useRef(null);


    const amountInWords = receiptData.amountInWords;


    const handleDownloadPdf = () => {
        const input = receiptRef.current;
        if (!input) {
            console.error("Receipt element not found");
            return;
        }

        html2canvas(input, {
            scale: 3,
            useCORS: true,
            logging: true,
        })
            .then((canvas) => {
                const imgData = canvas.toDataURL('image/png');
                const pdf = new jsPDF({
                    orientation: 'portrait',
                    unit: 'mm',
                    format: 'a4'
                });
                
                const topMarginMm = 10; // Reduced top margin to move receipt up
                const marginMm = 5;
                const pdfPageWidthMm = pdf.internal.pageSize.getWidth();
                const pdfPageHeightMm = pdf.internal.pageSize.getHeight();
                const effectiveWidthMm = pdfPageWidthMm - (2 * marginMm);
                const effectiveHeightMm = pdfPageHeightMm - topMarginMm - marginMm;
                const canvasWidthPx = canvas.width;
                const canvasHeightPx = canvas.height;
                const aspectRatio = canvasHeightPx / canvasWidthPx;

                let imageDisplayWidthMm = effectiveWidthMm;
                let imageDisplayHeightMm = imageDisplayWidthMm * aspectRatio;

                if (imageDisplayHeightMm > effectiveHeightMm) {
                    imageDisplayHeightMm = effectiveHeightMm;
                    imageDisplayWidthMm = imageDisplayHeightMm / aspectRatio;
                }

                const xOffsetMm = marginMm + (effectiveWidthMm - imageDisplayWidthMm) / 2;
                const yOffsetMm = topMarginMm;
                // const yOffsetMm = marginMm + (effectiveHeightMm - imageDisplayHeightMm) / 2;

                pdf.addImage(imgData, 'PNG', xOffsetMm, yOffsetMm, imageDisplayWidthMm, imageDisplayHeightMm);
                pdf.save(`receipt-${receiptData.transactionId || 'download'}.pdf`);
            })
            .catch(err => {
                console.error("Error generating PDF:", err);
                alert("An error occurred while generating the PDF. Please check the console for details.");
            });
    };
    const goBack = () => {
        // Always navigate back to reconciliation since this is the SuperAdmin Receipt component
        navigate("/reconciliation");
    }

    if (loading) {
        return (
            <div className="flex h-screen bg-gray-50">
                {/* Sidebar */}
                <Sidebar />
                
                {/* Main Content Area */}
                <div className="flex-1 flex flex-col overflow-hidden">
                    {/* Topbar */}
                    <Topbar />
                    
                    {/* Loading Content */}
                    <div className="flex-1 flex justify-center items-center">
                        <div className="text-center">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
                            <p className="text-gray-600">Loading receipt...</p>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // Show if no receipt data or error
    if (!receiptData || Object.keys(receiptData).length === 0) {
        return (
            <div className="flex h-screen bg-gray-50">
                {/* Sidebar */}
                <Sidebar />
                
                {/* Main Content Area */}
                <div className="flex-1 flex flex-col overflow-hidden">
                    {/* Topbar */}
                    <Topbar />
                    
                    {/* Error Content */}
                    <div className="flex-1 flex justify-center items-center p-6">
                        <div className="text-center max-w-md bg-white p-8 rounded-xl shadow-sm border border-gray-100">
                            <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                                </svg>
                            </div>
                            <h2 className="text-xl font-bold text-gray-800 mb-2">Unable to Load Bill Receipt</h2>
                            <p className="text-gray-500 text-sm mb-6">
                                {errorMessage || "Could not retrieve bill details from the server. Please verify the bill reference or return to the reconciliation list."}
                            </p>
                            <div className="flex justify-center gap-3">
                                <button
                                    onClick={goBack}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
                                >
                                    Back to Reconciliation
                                </button>
                                <button
                                    onClick={fetchData}
                                    className="px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg shadow-sm transition"
                                >
                                    Try Again
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    const issuedDateFormatted = formatDateSafe(receiptData.transactionDate);
    const dueDateFormatted = getDueDateSafe(receiptData.dueDate, receiptData.transactionDate);

    return (
        <div className="flex h-screen bg-gray-50">
            {/* Sidebar */}
            <Sidebar />
            
            {/* Main Content Area */}
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Topbar */}
                <Topbar />
                
                {/* Page Content */}
                <div className="flex-1 overflow-y-auto">
                    <div className='flex justify-between w-full px-5 md:px-20'>

                        <button
                            onClick={goBack}
                            className="mt-8 hover:bg-[#f4f4f4] text-[#555] font-semibold transition duration-150 ease-in-out flex items-center p-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#16a34a] focus:ring-opacity-50"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 mr-1">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
                            </svg>
                            <span>Back</span>
                        </button>

                        {/* Download Button */}
                        <button
                            onClick={handleDownloadPdf}
                            className="mt-8 bg-[#15803d] hover:bg-[#16a34a] text-[#ffffff] font-semibold rounded-lg shadow-md transition duration-150 ease-in-out flex items-center px-5 py-3 focus:outline-none focus:ring-2 focus:ring-[#16a34a] focus:ring-opacity-50"
                        >
                            <span className='mr-2'>Download</span>
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                            </svg>
                        </button>
                    </div>

                    <div className="p-4 sm:p-8 flex flex-col items-center min-h-screen font-sans">
                        <div ref={receiptRef} className="w-full max-w-4xl bg-[#ffffff] p-8 rounded-lg shadow-sm">
                            {/* Header Section with Logo and Title */}
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center flex-col">
                                    <img src="/images/sealLogo.svg" alt="Lagos State Seal" className="h-16 w-16 mr-4" />
                                    <div className="flex flex-col items-center">
                                        <p className="text-xs font-bold uppercase tracking-wider text-[#333333] ">
                                            UTILITIES SERVICE PROVIDER 
                                        </p>
                                        <p className="text-xs font-bold uppercase tracking-wider text-[#333333]">
                                            INITIATIVE BY THE LAGOS
                                        </p>
                                        <p className="text-xs font-bold uppercase tracking-wider text-[#333333]">
                                            STATE GOVERNMENT
                                        </p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="text-xs font-bold uppercase tracking-wider text-[#333333]">
                                        UTILITIES SERVICE PROVIDER INITIATIVE BY THE
                                    </p>
                                    <p className="text-xs font-bold uppercase tracking-wide text-[#333333]">
                                        LAGOS STATE GOVERNMENT
                                    </p>
                                    <p className="text-xs text-[#4F4F4F] mt-1">Address: Lagos House, Marina Lagos State</p>
                                </div>
                            </div>

                            {/* Blue separator line */}
                            <div className="w-full h-0.5 bg-[#D7DAE0] mb-10"></div>

                            {/* Billing Information */}
                            <div className="flex justify-between mb-12">
                                <div>
                                    <p className="text-sm text-[#828282] mb-2 font-medium">BILLED TO</p>
                                    <p className="text-lg font-bold text-[#333333]">{receiptData.recipientName}</p>
                                    <p className="text-sm text-[#828282] mt-1">Payer ID: {receiptData.paymentId}</p>
                                    {receiptData.phoneNumber && (
                                        <p className="text-xs text-[#828282] mt-0.5">Phone: {receiptData.phoneNumber}</p>
                                    )}
                                    {receiptData.address && (
                                        <p className="text-xs text-[#828282] mt-0.5">Address: {receiptData.address}</p>
                                    )}
                                </div>
                                <div className="text-right">
                                    <div className="flex items-center justify-end gap-2 mb-2">
                                        <p className="text-sm font-bold text-[#4988D3]">BILL REF: {receiptData.transactionRef}</p>
                                        <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                                            receiptData.status?.toLowerCase() === 'paid' || receiptData.status?.toLowerCase() === 'successful'
                                                ? 'bg-emerald-100 text-emerald-800' 
                                                : 'bg-amber-100 text-amber-800'
                                        }`}>
                                            {receiptData.status || "Pending"}
                                        </span>
                                    </div>
                                    <div className="flex justify-between gap-6 mt-3">
                                        <div>
                                            <p className="text-xs text-[#828282]">Issued on</p>
                                            <p className="text-sm font-medium text-gray-800">{issuedDateFormatted}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-[#828282]">Payment Due</p>
                                            <p className="text-sm font-medium text-gray-800">{dueDateFormatted}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Line Items Table */}
                            <div className="mb-6 bg-[#FAFAFA] px-4 py-4 rounded-lg">
                                <div className="grid grid-cols-12 gap-1 text-xs font-semibold text-gray-500 uppercase tracking-wider py-2">
                                    <div className='col-span-1'>S/N</div>
                                    <div className='col-span-8'>DESCRIPTION</div>
                                    <div className='col-span-3 text-end'>AMOUNT</div>
                                </div>
                                <div className='border-b border-[#D7DAE0] h-0.5 mx-auto mb-2'></div>
                                {receiptData.paymentItems?.map((item, index) => (
                                    <div key={index} className="grid grid-cols-12 gap-1 py-2 text-sm border-b border-gray-100 last:border-b-0">
                                        <div className='col-span-1 text-gray-600'>{index + 1}</div>
                                        <div className='col-span-8 text-gray-800'>{item.description}</div>
                                        <div className="font-semibold col-span-3 text-end text-sm text-gray-900">
                                            {receiptData.currencySymbol}{(Number(item.amount) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </div>
                                    </div>
                                ))}
                                
                                {/* Total row */}
                                <div className="grid grid-cols-12 gap-1 py-3 text-sm border-t-2 border-[#D7DAE0] mt-3">
                                    <div className='col-span-1'></div>
                                    <div className='col-span-8 font-bold text-gray-900'>TOTAL</div>
                                    <div className="font-bold col-span-3 text-end text-base text-gray-900">
                                        {receiptData.currencySymbol}{(receiptData.paymentItems?.reduce((sum, item) => sum + (Number(item.amount) || 0), 0) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                </div>
                            </div>

                            {/* Amount in words */}
                            {receiptData.amountInWords && (
                                <div className="mb-8 p-3 bg-gray-50 rounded-lg border border-gray-100">
                                    <p className="text-xs sm:text-sm text-gray-600">
                                        <span className="font-semibold text-gray-800">Amount in Words: </span>
                                        <span className="italic">{receiptData.amountInWords}</span>
                                    </p>
                                </div>
                            )}

                            {/* Thank you message */}
                            <div className="flex justify-between items-center mb-16">
                                <p className="text-sm font-semibold text-[#333333]">Thank you for your cooperation!</p>
                            </div>

                            {/* Footer */}
                            <div className='border-b border-[#D7DAE0] w-full h-0.5 mx-auto'></div>
                            <div className="text-center text-xs text-[#828282] mt-5">
                                <p>USP Initiative</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default BillsReceipt;