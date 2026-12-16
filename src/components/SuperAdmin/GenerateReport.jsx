import React, { useState } from 'react';
import api from '../../api/apiConfig';

// --- SVG Icon Components ---

const XMarkIcon = ({ className = "w-6 h-6" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
    </svg>
);

const CalendarDaysIcon = ({ className = "w-5 h-5" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
    </svg>
);

const ClockIcon = ({ className = "w-5 h-5" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
    </svg>
);

const PlusIcon = ({ className = "w-4 h-4" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
    </svg>
);

const TrashIcon = ({ className = "w-5 h-5" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12.54 0c-.342.052-.682.107-1.022.166m1.022-.165L5.8 19.673a2.25 2.25 0 0 0 2.244 2.077H15.92a2.25 2.25 0 0 0 2.244-2.077L19.228 5.79m-14.456 0a48.108 48.108 0 0 1 3.478-.397m12.54 0a48.108 48.108 0 0 1-3.478-.397m0 0a48.108 48.108 0 0 1-3.478-.397m0 0a48.108 48.108 0 0 0-3.478-.397M9.75 4.125c0-1.036.84-1.875 1.875-1.875h.75c1.036 0 1.875.84 1.875 1.875v.75c0 1.036-.84 1.875-1.875 1.875h-.75c-1.036 0-1.875-.84-1.875-1.875v-.75Z" />
    </svg>
);

const CheckCircleIcon = ({ className = "w-[93px] h-[93px]" }) => (
    <img
        src="/images/successimage.png"
        alt="Success"
        className={`${className} object-contain`}
        onError={(e) => {
            e.currentTarget.style.display = 'none';
        }}
    />
);

const XCircleIcon = ({ className = "w-12 h-12" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="m9.75 9.75 4.5 4.5m0-4.5-4.5 4.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
    </svg>
);

const LoadingSpinner = () => (
    <svg className="animate-spin h-12 w-12 text-green-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
);

// --- Form Helper Components ---

const CustomSelect = ({ icon, children, ...props }) => (
    <div className="relative w-full">
        {icon && <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">{icon}</div>}
        <select
            className={`appearance-none w-full bg-white border border-zinc-300 text-zinc-700 py-3 px-4 pr-9 rounded-lg leading-tight focus:outline-none focus:bg-white focus:border-green-500 text-sm cursor-pointer ${icon ? 'pl-10' : ''}`}
            {...props}
        >
            {children}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-zinc-600">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
            </svg>
        </div>
    </div>
);

const CustomInput = ({ icon, ...props }) => (
    <div className="relative w-full">
        {icon && <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">{icon}</div>}
        <input
            className={`w-full bg-white border border-zinc-300 text-zinc-700 py-3 px-4 rounded-lg leading-tight focus:outline-none focus:bg-white focus:border-green-500 text-sm ${icon ? 'pl-10' : ''}`}
            {...props}
        />
    </div>
);

const CustomRadio = ({ label, name, value, checked, onChange }) => (
    <label className="flex items-center space-x-2.5 cursor-pointer select-none">
        <input
            type="radio"
            name={name}
            value={value}
            checked={checked}
            onChange={onChange}
            className="hidden"
        />
        <span className={`w-5 h-5 flex items-center justify-center rounded-full border transition-colors ${checked ? 'border-green-700 bg-white' : 'border-zinc-300 bg-white'}`}>
            {checked && <span className="w-2.5 h-2.5 rounded-full bg-green-700"></span>}
        </span>
        <span className="text-zinc-700 text-sm font-medium">{label}</span>
    </label>
);

// --- Constants ---

const REPORT_TYPES = [
    { value: 'revenue', label: 'Revenue report' },
    { value: 'payment-history', label: 'Payment history' },
    { value: 'waste-pickup', label: 'Waste pickup' },
    { value: 'waste-disposed', label: 'Waste disposed' },
    { value: 'smartbin-request', label: 'Bin request lifecycle' },
    { value: 'smartbin-delivered', label: 'Bin delivered report' },
    { value: 'user-registration', label: 'User registration' },
    { value: 'unpaid-bills', label: 'Unpaid bills' },
];

const formatDisplayTime = (timeStr) => {
    if (!timeStr) return '9:00am';
    if (timeStr.includes('am') || timeStr.includes('pm')) return timeStr;
    const [hours, minutes] = timeStr.split(':');
    if (!hours) return timeStr;
    const h = parseInt(hours, 10);
    const m = minutes || '00';
    const ampm = h >= 12 ? 'pm' : 'am';
    const formattedH = h % 12 || 12;
    return `${formattedH}:${m}${ampm}`;
};

// --- Main Modal Component ---

const GenerateReportModal = ({ isOpen, onClose, onReportGenerated }) => {
    // 'form', 'processing', 'success', 'error'
    const [modalState, setModalState] = useState('form');
    const [reportMethod, setReportMethod] = useState('manual'); // 'manual' or 'auto'
    const [reportType, setReportType] = useState('revenue');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [primaryEmail, setPrimaryEmail] = useState(() => localStorage.getItem('email') || 'jidemomodu@gmail.com');
    const [secondaryEmails, setSecondaryEmails] = useState([]);
    const [reportSchedule, setReportSchedule] = useState('weekly');
    const [day, setDay] = useState('thursday');
    const [time, setTime] = useState('09:00');
    const [errorMessage, setErrorMessage] = useState('');

    // Dynamic Secondary Email handlers
    const addSecondaryEmail = () => {
        setSecondaryEmails(prev => [...prev, { id: Date.now(), value: '' }]);
    };

    const removeSecondaryEmail = (id) => {
        setSecondaryEmails(prev => prev.filter(email => email.id !== id));
    };

    const updateSecondaryEmail = (id, value) => {
        setSecondaryEmails(prev =>
            prev.map(email => email.id === id ? { ...email, value } : email)
        );
    };

    // Resets the form and closes the modal
    const handleClose = () => {
        setModalState('form');
        setReportMethod('manual');
        setReportType('revenue');
        setStartDate('');
        setEndDate('');
        setPrimaryEmail(localStorage.getItem('email') || 'jidemomodu@gmail.com');
        setSecondaryEmails([]);
        setReportSchedule('weekly');
        setDay('thursday');
        setTime('09:00');
        setErrorMessage('');
        onClose();
    };

    // Resets the form to its initial state
    const resetToForm = () => {
        setModalState('form');
    };

    // Helper text matching the auto reporting design banner
    const getHelperText = () => {
        const displayDay = day ? day.toLowerCase() : 'thursday';
        const displayTime = formatDisplayTime(time);
        if (reportSchedule === 'weekly') {
            return `Report will be sent every ${displayDay} by ${displayTime}`;
        }
        if (reportSchedule === 'monthly') {
            return `Report will be sent every month on ${displayDay} by ${displayTime}`;
        }
        if (reportSchedule === 'quarterly') {
            const capitalizedDay = day.charAt(0).toUpperCase() + day.slice(1).toLowerCase();
            return `Report will be sent first ${capitalizedDay} of the month after quarter ends by ${displayTime.toUpperCase()}`;
        }
        return `Report will be sent every ${displayDay} by ${displayTime}`;
    };

    // --- Form Submission Handler ---
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!reportType) {
            setErrorMessage('Please select a report type.');
            return;
        }

        if (reportMethod === 'manual') {
            if (!startDate || !endDate) {
                setErrorMessage('Please specify both a start date and an end date.');
                return;
            }

            if (new Date(startDate) > new Date(endDate)) {
                setErrorMessage('Start date cannot be after end date.');
                return;
            }
        } else {
            if (!primaryEmail) {
                setErrorMessage('Please enter a primary email address.');
                return;
            }
        }

        setModalState('processing');
        setErrorMessage('');

        try {
            const typeObj = REPORT_TYPES.find(t => t.value === reportType);
            const reportName = typeObj ? typeObj.label : 'Generated Report';

            let startIso;
            let endIso;

            if (reportMethod === 'manual') {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                startIso = new Date(startDate).toISOString();
                endIso = end.toISOString();
            } else {
                const now = new Date();
                const start = new Date();
                if (reportSchedule === 'weekly') {
                    start.setDate(now.getDate() - 7);
                } else if (reportSchedule === 'monthly') {
                    start.setMonth(now.getMonth() - 1);
                } else if (reportSchedule === 'quarterly') {
                    start.setMonth(now.getMonth() - 3);
                } else {
                    start.setDate(now.getDate() - 7);
                }
                startIso = start.toISOString();
                endIso = now.toISOString();
            }

            const payload = {
                reportName,
                type: reportType,
                startDate: startIso,
                endDate: endIso,
                reportMethod,
                ...(reportMethod === 'auto' ? {
                    primaryEmail,
                    secondaryEmails: secondaryEmails.map(s => s.value).filter(Boolean),
                    schedule: reportSchedule,
                    day,
                    time
                } : {})
            };

            const response = await api.post('/lawma/superadmin/reports/report', payload);
            const resData = response?.data;

            if (resData?.success !== false) {
                setModalState('success');
                if (onReportGenerated) {
                    onReportGenerated(resData?.data || resData);
                }
            } else {
                setErrorMessage(resData?.message || 'Failed to generate report.');
                setModalState('error');
            }
        } catch (error) {
            console.error('Failed to generate report:', error);
            const message = error?.response?.data?.message || error?.message || 'Something went wrong while generating your report.';
            setErrorMessage(Array.isArray(message) ? message.join(', ') : message);
            setModalState('error');
        }
    };

    // --- Render Functions for Each Modal State ---

    const renderForm = () => (
        <>
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-zinc-900">Generate Report</h2>
                <button
                    type="button"
                    onClick={handleClose}
                    className="text-zinc-500 hover:text-zinc-800 transition-colors p-1"
                >
                    <XMarkIcon className="w-6 h-6" />
                </button>
            </div>

            {errorMessage && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-center justify-between">
                    <span>{errorMessage}</span>
                    <button type="button" onClick={() => setErrorMessage('')} className="text-red-500 hover:text-red-700">
                        <XMarkIcon className="w-4 h-4" />
                    </button>
                </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col space-y-5">
                {/* Report Type */}
                <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-1.5">
                        Report type
                    </label>
                    <CustomSelect
                        value={reportType}
                        onChange={(e) => setReportType(e.target.value)}
                        required
                    >
                        {REPORT_TYPES.map(type => (
                            <option key={type.value} value={type.value}>{type.label}</option>
                        ))}
                    </CustomSelect>
                </div>

                {/* Report Method */}
                <div>
                    <label className="block text-sm font-medium text-zinc-700 mb-2">Report method</label>
                    <div className="flex space-x-6">
                        <CustomRadio
                            label="Manual Reporting"
                            name="reportMethod"
                            value="manual"
                            checked={reportMethod === 'manual'}
                            onChange={() => setReportMethod('manual')}
                        />
                        <CustomRadio
                            label="Auto Reporting"
                            name="reportMethod"
                            value="auto"
                            checked={reportMethod === 'auto'}
                            onChange={() => setReportMethod('auto')}
                        />
                    </div>
                </div>

                {/* --- Conditional Fields --- */}

                {/* Manual Reporting: Date Range */}
                {reportMethod === 'manual' && (
                    <div className="flex flex-col sm:flex-row sm:space-x-4 space-y-4 sm:space-y-0">
                        <div className="w-full">
                            <label className="block text-sm font-medium text-zinc-700 mb-1.5">
                                Start date <span className="text-red-500">*</span>
                            </label>
                            <CustomInput
                                type="date"
                                icon={<CalendarDaysIcon className="text-zinc-400" />}
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                required
                            />
                        </div>
                        <div className="w-full">
                            <label className="block text-sm font-medium text-zinc-700 mb-1.5">
                                End date <span className="text-red-500">*</span>
                            </label>
                            <CustomInput
                                type="date"
                                icon={<CalendarDaysIcon className="text-zinc-400" />}
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                required
                            />
                        </div>
                    </div>
                )}

                {/* Auto Reporting Fields */}
                {reportMethod === 'auto' && (
                    <div className="flex flex-col space-y-4">
                        {/* Primary Email */}
                        <div>
                            <label className="block text-sm font-medium text-zinc-700 mb-1.5">
                                Primary email
                            </label>
                            <CustomInput
                                type="email"
                                value={primaryEmail}
                                onChange={(e) => setPrimaryEmail(e.target.value)}
                                placeholder="Enter primary email"
                                required
                            />
                        </div>

                        {/* Secondary Emails */}
                        {secondaryEmails.map((email, index) => (
                            <div key={email.id} className="flex items-center space-x-2">
                                <CustomInput
                                    type="email"
                                    value={email.value}
                                    onChange={(e) => updateSecondaryEmail(email.id, e.target.value)}
                                    placeholder={`Secondary email ${index + 1}`}
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => removeSecondaryEmail(email.id)}
                                    className="p-2 text-red-500 hover:text-red-700 cursor-pointer"
                                >
                                    <TrashIcon className="w-5 h-5" />
                                </button>
                            </div>
                        ))}

                        {/* + Add secondary emails button */}
                        <button
                            type="button"
                            onClick={addSecondaryEmail}
                            className="flex items-center space-x-1.5 text-sm font-medium text-green-700 hover:text-green-800 self-start cursor-pointer"
                        >
                            <PlusIcon className="w-4 h-4 text-green-700" />
                            <span>Add secondary emails</span>
                        </button>

                        {/* Report Schedule */}
                        <div>
                            <label className="block text-sm font-medium text-zinc-700 mb-1.5">
                                Report schedule
                            </label>
                            <CustomSelect
                                value={reportSchedule}
                                onChange={(e) => setReportSchedule(e.target.value)}
                                required
                            >
                                <option value="weekly">Weekly</option>
                                <option value="monthly">Monthly</option>
                                <option value="quarterly">Quarterly</option>
                            </CustomSelect>
                        </div>

                        {/* Date & Time */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1.5">
                                    Date
                                </label>
                                <CustomSelect
                                    icon={<CalendarDaysIcon className="text-zinc-400" />}
                                    value={day}
                                    onChange={(e) => setDay(e.target.value)}
                                    required
                                >
                                    <option value="monday">Monday</option>
                                    <option value="tuesday">Tuesday</option>
                                    <option value="wednesday">Wednesday</option>
                                    <option value="thursday">Thursday</option>
                                    <option value="friday">Friday</option>
                                    <option value="saturday">Saturday</option>
                                    <option value="sunday">Sunday</option>
                                </CustomSelect>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1.5">
                                    Time
                                </label>
                                <CustomInput
                                    type="time"
                                    icon={<ClockIcon className="text-zinc-400" />}
                                    value={time}
                                    onChange={(e) => setTime(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        {/* Helper Text Banner */}
                        <div className="self-start">
                            <div className="inline-block bg-blue-50 text-blue-600 text-xs px-3 py-1.5 rounded-md font-medium">
                                {getHelperText()}
                            </div>
                        </div>
                    </div>
                )}

                {/* Submit Button */}
                <div className="pt-2">
                    <button
                        type="submit"
                        className="w-full bg-[#0f6b3e] hover:bg-green-700 text-white font-medium py-3 px-4 rounded-lg shadow-sm transition duration-150 ease-in-out flex items-center justify-center cursor-pointer"
                    >
                        Generate report
                    </button>
                </div>
            </form>
        </>
    );

    const renderProcessing = () => (
        <div className="flex flex-col items-center justify-center text-center py-8">
            <LoadingSpinner />
            <h2 className="text-2xl font-semibold text-zinc-900 mt-6 mb-2">Report is processing</h2>
            <p className="text-zinc-600 max-w-xs mb-8">
                Your request is processing. We are compiling your report analytics now...
            </p>
        </div>
    );

    const renderSuccess = () => (
        <div className="flex flex-col items-center justify-center text-center py-8">
            <CheckCircleIcon className="w-16 h-16 text-green-600 mb-2" />
            <h2 className="text-2xl font-semibold text-zinc-900 mt-4 mb-2">Report Generated</h2>
            <p className="text-zinc-600 max-w-xs mb-8">
                {reportMethod === 'auto'
                    ? 'Your auto report schedule has been configured successfully.'
                    : 'Your report has been successfully generated and is available in your reports list.'}
            </p>
            <button
                type="button"
                onClick={handleClose}
                className="w-full bg-green-600 text-white font-semibold py-3 px-4 rounded-lg hover:bg-green-700 transition-colors duration-200 cursor-pointer"
            >
                Done
            </button>
        </div>
    );

    const renderError = () => (
        <div className="flex flex-col items-center justify-center text-center py-8">
            <XCircleIcon className="w-16 h-16 text-red-600 mb-2" />
            <h2 className="text-2xl font-semibold text-zinc-900 mt-4 mb-2">Error Generating Report</h2>
            <p className="text-zinc-600 max-w-xs mb-8">
                {errorMessage || "Something went wrong while generating your report. Please try again."}
            </p>
            <button
                type="button"
                onClick={resetToForm}
                className="w-full bg-red-600 text-white font-semibold py-3 px-4 rounded-lg hover:bg-red-700 transition-colors duration-200 cursor-pointer"
            >
                Try Again
            </button>
        </div>
    );

    const renderModalContent = () => {
        switch (modalState) {
            case 'form':
                return renderForm();
            case 'processing':
                return renderProcessing();
            case 'success':
                return renderSuccess();
            case 'error':
                return renderError();
            default:
                return renderForm();
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-zinc-900/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl w-full max-w-lg p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
                {renderModalContent()}
            </div>
        </div>
    );
};

export default GenerateReportModal;
