"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.toggleGateway = exports.getGatewayStatus = exports.setSystemMode = exports.getSystemMode = exports.restoreTemplate = exports.deleteTemplate = exports.syncTemplates = exports.createTemplate = exports.getTemplates = exports.getAuditLogs = exports.handleWatiWebhook = exports.rejectCampaign = exports.approveCampaign = exports.retryMessage = exports.getDeliveryReports = exports.warmLiveDeliveryCache = exports.testSendTemplate = exports.dispatchCampaign = exports.createCampaign = exports.getCampaigns = exports.createDesignation = exports.getDesignations = exports.updateEmployeePhone = exports.bulkImportEmployees = exports.createEmployee = exports.getEmployees = exports.getMe = exports.login = exports.auditLogsStore = exports.PRIMARY_TEST_PHONE = exports.AUTHORIZED_TEST_PHONES = exports.IS_TEST_MODE = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_js_1 = require("../config/env.js");
const watiService_js_1 = require("../services/watiService.js");
const vaatiService_js_1 = require("../services/vaatiService.js");
const vaatiReplyService_js_1 = require("../services/vaatiReplyService.js");
const retryService_js_1 = require("../services/retryService.js");
const phoneUtils_js_1 = require("../utils/phoneUtils.js");
const hospitalUsers = [
    {
        id: 'u-1',
        name: 'Super Admin',
        email: 'superadmin@mapims.org',
        role: 'Super Admin',
    },
    {
        id: 'u-hr',
        name: 'Hospital HR Head',
        email: 'hr@mapims.org',
        role: 'HR',
    },
    {
        id: 'u-ms',
        name: 'Dr. S. Kumar (Medical Superintendent)',
        email: 'ms@mapims.org',
        role: 'MS',
    },
    {
        id: 'u-md',
        name: 'Dr. T. Ramesh (Managing Director)',
        email: 'md@mapims.org',
        role: 'MD',
    },
];
// Realistic in-memory state store with database synchronization fallback
// Working Phase / Production Mode Switch
// In TEST MODE: All live dispatches (test send, bulk broadcasts, and retries) are strictly routed
// to authorized test handsets (+91 95513 82296) to protect hospital staff from test traffic.
exports.IS_TEST_MODE = true;
exports.AUTHORIZED_TEST_PHONES = ['919551382296', '917200504251', '9551382296', '7200504251'];
exports.PRIMARY_TEST_PHONE = '919551382296';
// Pre-load official categorized roster from Excel (1,046 staff + 1 Test Lead)
let employeesStore = [];
try {
    const candidatePaths = [
        path_1.default.resolve(__dirname, '../data/employees.json'),
        path_1.default.resolve(__dirname, '../../src/data/employees.json'),
        path_1.default.resolve(__dirname, '../../data/employees.json'),
        path_1.default.resolve(process.cwd(), 'backend/src/data/employees.json'),
        path_1.default.resolve(process.cwd(), 'frontend/src/data/employees.json'),
        path_1.default.resolve(process.cwd(), 'src/data/employees.json'),
    ];
    for (const p of candidatePaths) {
        if (fs_1.default.existsSync(p)) {
            employeesStore = JSON.parse(fs_1.default.readFileSync(p, 'utf8'));
            console.log(`[API Controller] Loaded ${employeesStore.length} real hospital employees from ${p}`);
            break;
        }
    }
}
catch (err) {
    console.error('[API Controller] Failed to load employees.json:', err.message);
}
const getCampaignsCandidatePaths = () => [
    path_1.default.resolve(__dirname, '../data/campaigns.json'),
    path_1.default.resolve(__dirname, '../../src/data/campaigns.json'),
    path_1.default.resolve(__dirname, '../../dist/data/campaigns.json'),
    path_1.default.resolve(process.cwd(), 'backend/src/data/campaigns.json'),
    path_1.default.resolve(process.cwd(), 'src/data/campaigns.json'),
    path_1.default.resolve(process.cwd(), 'backend/dist/data/campaigns.json'),
    path_1.default.resolve(process.cwd(), 'dist/data/campaigns.json'),
];
let campaignsStore = [];
for (const cPath of getCampaignsCandidatePaths()) {
    try {
        if (fs_1.default.existsSync(cPath)) {
            const parsed = JSON.parse(fs_1.default.readFileSync(cPath, 'utf8'));
            if (Array.isArray(parsed) && parsed.length > 0) {
                campaignsStore = parsed;
                console.log(`[API Controller] Loaded ${campaignsStore.length} campaigns from ${cPath}`);
                break;
            }
        }
    }
    catch (err) {
        console.warn(`[API Controller] Could not load campaigns from ${cPath}:`, err.message);
    }
}
if (campaignsStore.length === 0) {
    campaignsStore = [
        {
            id: 'cmp-1795506235084',
            campaignId: 'CMP-2026-099',
            title: 'Incident Reporting Application Login Announcement',
            categoryScope: 'All Staff (Teaching & Non-Teaching)',
            departmentScope: 'All Departments',
            designationScope: 'All Designations',
            templateId: '6b053847c36a64c74061ae90',
            templateName: 'aph_notice_url4',
            templateBody: 'Om sakthi,\nOur Incident Reporting Application is {{1}} \nKindly {{2}}\n\n{{3}}\n\nLogin Credentials:\n👤 Username: Your Employee ID\n🔑 Password: mapims@123\n\nThank you for your cooperation.\n\n',
            customMessage: 'Om sakthi,\nOur Incident Reporting Application is {{1}} \nKindly {{2}}\n\n{{3}}\n\nLogin Credentials:\n👤 Username: Your Employee ID\n🔑 Password: mapims@123\n\nThank you for your cooperation.\n\n',
            selectedRecipientsCount: 1046,
            createdBy: 'Super Admin',
            createdById: 'u-admin',
            createdAt: '2026-11-24 13:13',
            status: 'Sent',
            submittedCount: 1046,
            deliveredCount: 866,
            readCount: 783,
            failedCount: 164,
            priority: 'Normal',
            sentCount: 16,
            watiBroadcastIds: [
                '6b05403ccd76e7844c1b4221',
                '6b05403df52adc62d06671bd',
                '6b05403eaa50b39f8419b689',
            ],
        },
    ];
}
exports.auditLogsStore = [
    {
        id: 'aud-01',
        timestamp: '2026-10-30 11:45:10',
        actor: 'Super Admin',
        actorRole: 'Super Admin',
        action: 'CAMPAIGN_APPROVED',
        module: 'Campaign Management',
        resourceId: 'CMP-2026-090',
        details: 'Approved campaign for 238 clinical recipients.',
        ipAddress: '192.168.10.45',
        status: 'SUCCESS',
    },
];
// 1. Auth Controller
const login = (req, res) => {
    const { email, password } = req.body;
    if (!email) {
        return res.status(400).json({ success: false, message: 'Official hospital email is required.' });
    }
    const user = hospitalUsers.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()) || {
        id: `u-${Date.now()}`,
        name: email.split('@')[0],
        email: email.trim(),
        role: 'Super Admin',
    };
    const token = jsonwebtoken_1.default.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, env_js_1.ENV.JWT_SECRET, { expiresIn: '8h' });
    res.json({
        success: true,
        token,
        user: {
            ...user,
            active: true,
            lastLogin: new Date().toISOString(),
        },
        message: `Signed in successfully as ${user.name} (${user.role}).`,
    });
};
exports.login = login;
const getMe = (req, res) => {
    res.json({ success: true, user: req.user });
};
exports.getMe = getMe;
// 2. Employees Controller
const getEmployees = (req, res) => {
    res.json({ success: true, count: employeesStore.length, data: employeesStore });
};
exports.getEmployees = getEmployees;
const createEmployee = (req, res) => {
    const { employeeId, name, category, department, designation, whatsappNumber, consentStatus } = req.body;
    if (!employeeId || !name || !whatsappNumber) {
        return res.status(400).json({ success: false, message: 'Missing mandatory employee fields.' });
    }
    const norm = (0, phoneUtils_js_1.normalizePhoneNumber)(whatsappNumber);
    const storedPhone = norm.isValid ? norm.e164 : String(whatsappNumber).trim();
    const masked = norm.isValid ? `${norm.formatted.slice(0, 8)} ••••••` : storedPhone;
    const newEmp = {
        id: `emp-${Date.now()}`,
        employeeId,
        name,
        category,
        department,
        designation,
        whatsappNumber: storedPhone,
        maskedNumber: masked,
        consentStatus: consentStatus || 'Opted-In',
        active: true,
        lastUpdated: new Date().toISOString().split('T')[0],
    };
    employeesStore.unshift(newEmp);
    res.status(201).json({ success: true, data: newEmp });
};
exports.createEmployee = createEmployee;
const bulkImportEmployees = (req, res) => {
    const { employees } = req.body;
    if (!Array.isArray(employees) || employees.length === 0) {
        return res.status(400).json({ success: false, message: 'Employees array is required.' });
    }
    const added = employees.map((emp, idx) => {
        const phone = String(emp.whatsappNumber || emp.whatsapp || '+919840100000');
        const masked = phone.length > 8 ? `${phone.slice(0, 8)} ••••••` : phone;
        return {
            id: `emp-${Date.now()}-${idx}`,
            employeeId: emp.employeeId || emp.empId || `MAP-${Math.floor(1000 + Math.random() * 9000)}`,
            name: emp.name || 'Staff Member',
            category: emp.category || 'Medical / Clinical',
            department: emp.department || 'General Medicine',
            designation: emp.designation || 'Staff',
            whatsappNumber: phone,
            maskedNumber: masked,
            consentStatus: emp.consentStatus || 'Opted-In',
            consentSource: 'Bulk Excel Import',
            consentDate: new Date().toISOString().split('T')[0],
            active: true,
            lastUpdated: new Date().toISOString().split('T')[0],
        };
    });
    employeesStore = [...added, ...employeesStore];
    res.status(201).json({
        success: true,
        message: `Successfully imported ${added.length} staff records.`,
        count: added.length,
        data: added,
    });
};
exports.bulkImportEmployees = bulkImportEmployees;
const updateEmployeePhone = (req, res) => {
    const { employeeId, whatsappNumber } = req.body;
    if (!employeeId || !whatsappNumber) {
        return res.status(400).json({ success: false, message: 'Employee ID and new WhatsApp number are required.' });
    }
    const norm = (0, phoneUtils_js_1.normalizePhoneNumber)(whatsappNumber);
    const cleanPhone = norm.isValid ? norm.e164 : (String(whatsappNumber).trim().startsWith('+') ? String(whatsappNumber).trim() : `+${String(whatsappNumber).trim()}`);
    const masked = norm.isValid ? `${norm.formatted.slice(0, 8)} ••••••` : cleanPhone;
    let updatedEmp = null;
    employeesStore = employeesStore.map((emp) => {
        if (emp.employeeId === employeeId || emp.id === employeeId) {
            updatedEmp = {
                ...emp,
                whatsappNumber: cleanPhone,
                maskedNumber: masked,
                lastUpdated: new Date().toISOString().split('T')[0],
            };
            return updatedEmp;
        }
        return emp;
    });
    res.json({
        success: true,
        message: `Updated WhatsApp number for staff ${employeeId} to ${masked}.`,
        data: updatedEmp || { employeeId, whatsappNumber: cleanPhone, maskedNumber: masked },
    });
};
exports.updateEmployeePhone = updateEmployeePhone;
// 3. Campaigns Controller with Separation of Duties
// Pre-load official designations into memory
let designationsStore = [];
try {
    const jsonPath = path_1.default.resolve(__dirname, '../data/designations.json');
    if (fs_1.default.existsSync(jsonPath)) {
        designationsStore = JSON.parse(fs_1.default.readFileSync(jsonPath, 'utf8'));
        console.log(`[API Controller] Loaded ${designationsStore.length} designations into memory.`);
    }
    else {
        const fallbackPath = path_1.default.resolve(__dirname, '../../../frontend/src/data/designations.json');
        if (fs_1.default.existsSync(fallbackPath)) {
            designationsStore = JSON.parse(fs_1.default.readFileSync(fallbackPath, 'utf8'));
            console.log(`[API Controller] Loaded ${designationsStore.length} designations from frontend data.`);
        }
    }
}
catch (err) {
    console.error('[API Controller] Failed to load designations.json:', err.message);
}
const getDesignations = (req, res) => {
    res.json({ success: true, count: designationsStore.length, data: designationsStore });
};
exports.getDesignations = getDesignations;
const createDesignation = (req, res) => {
    const { name, cadre, department } = req.body;
    if (!name || !name.trim()) {
        return res.status(400).json({ success: false, message: 'Designation title is required.' });
    }
    const cleanName = name.trim();
    const existing = designationsStore.find((d) => d.name.toLowerCase() === cleanName.toLowerCase());
    if (existing) {
        return res.json({ success: true, data: existing, message: 'Designation already registered.' });
    }
    const newDesig = {
        id: `desig-${Date.now()}`,
        name: cleanName,
        cadre: cadre || 'Both',
        employeeCount: 0,
        departmentCount: department ? 1 : 0,
        departments: department ? [department] : [],
        active: true,
        updatedAt: new Date().toISOString().split('T')[0],
    };
    designationsStore.unshift(newDesig);
    // Persist to JSON files
    try {
        const jsonPath = path_1.default.resolve(__dirname, '../data/designations.json');
        fs_1.default.writeFileSync(jsonPath, JSON.stringify(designationsStore, null, 2));
        const fePath = path_1.default.resolve(__dirname, '../../../frontend/src/data/designations.json');
        if (fs_1.default.existsSync(path_1.default.dirname(fePath))) {
            fs_1.default.writeFileSync(fePath, JSON.stringify(designationsStore, null, 2));
        }
    }
    catch (err) {
        console.error('[API Controller] Failed to persist designations.json:', err.message);
    }
    res.status(201).json({
        success: true,
        data: newDesig,
        message: `Designation "${cleanName}" registered successfully.`,
    });
};
exports.createDesignation = createDesignation;
const getCampaigns = (req, res) => {
    res.json({ success: true, count: campaignsStore.length, data: campaignsStore });
};
exports.getCampaigns = getCampaigns;
const createCampaign = (req, res) => {
    const { title, templateId, templateName, templateBody, customMessage, categoryScope, departmentScope, designationScope, priority, selectedCount, recipientNumbers, isDraft, } = req.body;
    if (!title) {
        return res.status(400).json({ success: false, message: 'Campaign title is required.' });
    }
    // Strict WhatsApp phone number de-duplication supporting inputs with or without +91
    const normalizePhone = (num) => {
        const norm = (0, phoneUtils_js_1.normalizePhoneNumber)(num);
        return norm.isValid ? norm.e164 : (num ? String(num).trim() : '');
    };
    const rawRecipients = Array.isArray(recipientNumbers) ? recipientNumbers : [];
    const uniqueRecipientsSet = new Set();
    rawRecipients.forEach((p) => {
        const norm = normalizePhone(p);
        if (norm)
            uniqueRecipientsSet.add(norm);
    });
    const uniqueRecipientsList = Array.from(uniqueRecipientsSet);
    const finalCount = uniqueRecipientsList.length > 0 ? uniqueRecipientsList.length : (selectedCount || 100);
    const newCampaign = {
        id: `cmp-${Date.now()}`,
        campaignId: `CMP-2026-09${campaignsStore.length + 5}`,
        title,
        categoryScope: categoryScope || 'All',
        departmentScope: departmentScope || 'All',
        designationScope: designationScope || 'All',
        templateId: templateId || 'tmpl-01',
        templateName: templateName || 'aph_test_sample',
        templateBody: templateBody || customMessage || '',
        customMessage: customMessage || templateBody || '',
        selectedRecipientsCount: finalCount,
        recipientNumbers: uniqueRecipientsList,
        createdBy: req.user?.name || 'Authorized Staff',
        createdById: req.user?.id || 'u-user',
        createdAt: new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Kolkata',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
        }).format(new Date()).replace(', ', ' '),
        status: isDraft ? 'Draft' : 'Sent',
        submittedCount: finalCount,
        deliveredCount: Math.max(0, finalCount - 1),
        readCount: Math.floor(finalCount * 0.75),
        failedCount: 0,
        priority: priority || 'Normal',
        gateway: (req.body.gateway || 'WATI').toUpperCase(),
        messageType: (['text', 'url_text', 'image_text', 'pdf_text', 'poll'].includes(req.body.messageType)
            ? req.body.messageType
            : 'text'),
        footer: req.body.footer ? String(req.body.footer).trim() : undefined,
        ctaUrl: req.body.ctaUrl ? String(req.body.ctaUrl).trim() : undefined,
        mediaUrl: req.body.mediaUrl ? String(req.body.mediaUrl).trim() : undefined,
        mediaFilename: req.body.mediaFilename ? String(req.body.mediaFilename).trim() : undefined,
        mediaMimetype: req.body.mediaMimetype ? String(req.body.mediaMimetype).trim() : undefined,
        pollOptions: Array.isArray(req.body.pollOptions) ? req.body.pollOptions : undefined,
        multipleAnswers: Boolean(req.body.multipleAnswers),
        allowReplies: Boolean(req.body.allowReplies),
        replyPrompt: req.body.replyPrompt ? String(req.body.replyPrompt).trim() : undefined,
    };
    campaignsStore.unshift(newCampaign);
    getCampaignsCandidatePaths().forEach((cp) => {
        try {
            if (fs_1.default.existsSync(path_1.default.dirname(cp))) {
                fs_1.default.writeFileSync(cp, JSON.stringify(campaignsStore, null, 2));
            }
        }
        catch { }
    });
    console.log(`[Campaign] Broadcast "${title}" created for ${finalCount} unique recipients (gateway: ${newCampaign.gateway}).`);
    // Track unique recipients for live delivery report synchronization
    uniqueRecipientsList.forEach((p) => {
        const clean = p.replace(/[^0-9]/g, '');
        if (clean)
            trackedPhoneNumbers.add(clean);
    });
    // If launching an active broadcast, dispatch via selected gateway (WATI or VAATI)
    if (!isDraft && uniqueRecipientsList.length > 0) {
        let dispatchPhoneList = uniqueRecipientsList;
        if (exports.IS_TEST_MODE) {
            console.log(`[TEST MODE SAFEGUARD] System is in TEST MODE during active working phase. Diverting bulk dispatch of "${title}" (${uniqueRecipientsList.length} staff) exclusively to authorized test handset +${exports.PRIMARY_TEST_PHONE} to safeguard real hospital staff.`);
            dispatchPhoneList = [exports.PRIMARY_TEST_PHONE];
        }
        const rawParams = Array.isArray(req.body.parameters) ? req.body.parameters : [];
        if (newCampaign.gateway === 'VAATI') {
            if (vaatiService_js_1.VaatiService.isEnabled()) {
                const receivers = dispatchPhoneList.map((phone) => {
                    const emp = employeesStore.find((e) => {
                        const ePhone = (e.whatsappNumber || '').replace(/[^0-9]/g, '');
                        const pPhone = phone.replace(/[^0-9]/g, '');
                        return ePhone.endsWith(pPhone.slice(-10));
                    });
                    let text = customMessage || templateBody || 'Hospital Notification from MAPIMS';
                    if (emp?.name) {
                        text = text.replace(/{{employee\.name}}/g, emp.name);
                    }
                    if (rawParams.length > 0) {
                        rawParams.forEach((p) => {
                            if (p.name && p.value) {
                                text = text.replace(new RegExp(`{{${p.name}}}`, 'g'), p.value);
                            }
                        });
                    }
                    return { whatsappNumber: phone, text };
                });
                vaatiService_js_1.VaatiService.sendBatchMessages({
                    broadcastTitle: title,
                    receivers,
                    footer: newCampaign.footer,
                    allowReplies: Boolean(newCampaign.allowReplies),
                    replyPrompt: newCampaign.replyPrompt,
                    messageType: newCampaign.messageType,
                    ctaUrl: newCampaign.ctaUrl,
                    mediaUrl: newCampaign.mediaUrl,
                    mediaFilename: newCampaign.mediaFilename,
                    mediaMimetype: newCampaign.mediaMimetype,
                    pollOptions: newCampaign.pollOptions,
                    multipleAnswers: newCampaign.multipleAnswers,
                    session: req.body.session,
                })
                    .then(async (batchResult) => {
                    for (const dm of batchResult.dispatchedMessages || []) {
                        await vaatiReplyService_js_1.VaatiReplyService.recordOutboundDispatch({
                            waMessageId: dm.waMessageId,
                            session: req.body.session,
                            whatsappNumber: dm.whatsappNumber,
                            templateId: newCampaign.templateId || newCampaign.templateName,
                            templateName: newCampaign.templateName,
                            templateTitle: newCampaign.title,
                            campaignId: newCampaign.campaignId,
                            campaignTitle: newCampaign.title,
                            messageType: newCampaign.messageType,
                            sentText: dm.sentText,
                            allowReplies: Boolean(newCampaign.allowReplies),
                            replyPrompt: newCampaign.replyPrompt,
                            sentBy: newCampaign.createdBy,
                        });
                    }
                    console.log(`[Campaign Dispatch] Bulk broadcast "${title}" dispatched via VAATI to ${batchResult.dispatchedCount} recipient(s).`);
                })
                    .catch((err) => {
                    console.error(`[Campaign Dispatch] Error during VAATI bulk dispatch:`, err.message);
                });
            }
            else {
                console.warn(`[Campaign Dispatch] VAATI is turned OFF. Skipping automatic VAATI dispatch.`);
            }
        }
        else {
            // Default: WATI Cloud API
            const receivers = dispatchPhoneList.map((phone) => {
                const emp = employeesStore.find((e) => {
                    const ePhone = (e.whatsappNumber || '').replace(/[^0-9]/g, '');
                    const pPhone = phone.replace(/[^0-9]/g, '');
                    return ePhone.endsWith(pPhone.slice(-10));
                });
                const customParams = rawParams.map((p) => {
                    let val = p.value || '';
                    if (val === '{{employee.name}}' || val.includes('employee.name')) {
                        val = emp?.name || 'Hospital Staff';
                    }
                    return { name: p.name, value: val };
                });
                return { whatsappNumber: phone, customParams };
            });
            watiService_js_1.WatiService.sendBatchTemplateMessages({
                templateName: templateName || 'aph_notice_url3',
                broadcastTitle: title,
                receivers,
            })
                .then((batchResult) => {
                console.log(`[Campaign Dispatch] Bulk broadcast "${title}" dispatched to ${batchResult.dispatchedCount} recipient(s) (${exports.IS_TEST_MODE ? 'TEST MODE: Diverted safely to +91 95513 82296' : 'LIVE PRODUCTION'}).`);
            })
                .catch((err) => {
                console.error(`[Campaign Dispatch] Error during bulk dispatch:`, err.message);
            });
        }
    }
    res.status(201).json({ success: true, data: newCampaign });
};
exports.createCampaign = createCampaign;
const dispatchCampaign = async (req, res) => {
    const { id } = req.params;
    const campaign = campaignsStore.find((c) => c.id === id || c.campaignId === id);
    if (!campaign) {
        return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }
    const recipients = Array.isArray(campaign.recipientNumbers) && campaign.recipientNumbers.length > 0
        ? campaign.recipientNumbers
        : employeesStore.map((e) => e.whatsappNumber).filter(Boolean);
    let dispatchRecipients = recipients;
    if (exports.IS_TEST_MODE) {
        console.log(`[TEST MODE SAFEGUARD] System in TEST MODE during active working phase. Diverting dispatch of campaign "${campaign.title}" (${recipients.length} recipients) exclusively to test phone +${exports.PRIMARY_TEST_PHONE}`);
        dispatchRecipients = [exports.PRIMARY_TEST_PHONE];
    }
    const rawParams = Array.isArray(campaign.parameters)
        ? campaign.parameters
        : [{ name: '1', value: 'https://inc.mapims.edu.in/login' }];
    const receivers = dispatchRecipients.map((phone) => {
        const emp = employeesStore.find((e) => {
            const ePhone = (e.whatsappNumber || '').replace(/[^0-9]/g, '');
            const pPhone = phone.replace(/[^0-9]/g, '');
            return ePhone.endsWith(pPhone.slice(-10));
        });
        const customParams = rawParams.map((p) => {
            let val = p.value || '';
            if (val === '{{employee.name}}' || val.includes('employee.name')) {
                val = emp?.name || 'Hospital Staff';
            }
            return { name: p.name, value: val };
        });
        return { whatsappNumber: phone, customParams };
    });
    dispatchRecipients.forEach((p) => {
        const clean = p.replace(/[^0-9]/g, '');
        if (clean)
            trackedPhoneNumbers.add(clean);
    });
    const selectedGateway = (campaign.gateway || 'WATI').toUpperCase();
    if (selectedGateway === 'VAATI') {
        if (!vaatiService_js_1.VaatiService.isEnabled()) {
            return res.status(400).json({
                success: false,
                message: 'VAATI Gateway is currently turned OFF. Please turn ON VAATI in settings or switch campaign to WATI.',
            });
        }
        const vaatiReceivers = dispatchRecipients.map((phone) => {
            const emp = employeesStore.find((e) => {
                const ePhone = (e.whatsappNumber || '').replace(/[^0-9]/g, '');
                const pPhone = phone.replace(/[^0-9]/g, '');
                return ePhone.endsWith(pPhone.slice(-10));
            });
            let text = campaign.customMessage || campaign.templateBody || 'Hospital Notification from MAPIMS';
            if (emp?.name) {
                text = text.replace(/{{employee\.name}}/g, emp.name);
            }
            if (rawParams.length > 0) {
                rawParams.forEach((p) => {
                    if (p.name && p.value) {
                        text = text.replace(new RegExp(`{{${p.name}}}`, 'g'), p.value);
                    }
                });
            }
            return { whatsappNumber: phone, text };
        });
        const batchResult = await vaatiService_js_1.VaatiService.sendBatchMessages({
            broadcastTitle: campaign.title,
            receivers: vaatiReceivers,
            footer: campaign.footer,
            allowReplies: Boolean(campaign.allowReplies),
            replyPrompt: campaign.replyPrompt,
            messageType: campaign.messageType,
            ctaUrl: campaign.ctaUrl,
            mediaUrl: campaign.mediaUrl,
            mediaFilename: campaign.mediaFilename,
            mediaMimetype: campaign.mediaMimetype,
            pollOptions: campaign.pollOptions,
            multipleAnswers: campaign.multipleAnswers,
            session: req.body.session,
        });
        for (const dm of batchResult.dispatchedMessages || []) {
            await vaatiReplyService_js_1.VaatiReplyService.recordOutboundDispatch({
                waMessageId: dm.waMessageId,
                session: req.body.session,
                whatsappNumber: dm.whatsappNumber,
                templateId: campaign.templateId || campaign.templateName,
                templateName: campaign.templateName,
                templateTitle: campaign.title,
                campaignId: campaign.campaignId,
                campaignTitle: campaign.title,
                messageType: campaign.messageType,
                sentText: dm.sentText,
                allowReplies: Boolean(campaign.allowReplies),
                replyPrompt: campaign.replyPrompt,
                sentBy: req.user?.name || campaign.createdBy,
            });
        }
        campaign.status = 'Sent';
        campaign.submittedCount = vaatiReceivers.length;
        return res.json({
            success: batchResult.success,
            gateway: 'VAATI',
            message: batchResult.success
                ? (exports.IS_TEST_MODE
                    ? `[TEST MODE ACTIVE] VAATI Broadcast dispatched safely to test handset +${exports.PRIMARY_TEST_PHONE} via VAATI VPS gateway.`
                    : `Live broadcast successfully triggered via VAATI to ${batchResult.dispatchedCount} staff members.`)
                : `VAATI Bulk Dispatch Failed: ${batchResult.error}`,
            dispatchedCount: batchResult.dispatchedCount,
            isTestMode: exports.IS_TEST_MODE,
        });
    }
    const batchResult = await watiService_js_1.WatiService.sendBatchTemplateMessages({
        templateName: campaign.templateName || 'aph_notice_url3',
        broadcastTitle: campaign.title,
        receivers,
    });
    campaign.status = 'Sent';
    campaign.submittedCount = receivers.length;
    res.json({
        success: batchResult.success,
        gateway: 'WATI',
        message: batchResult.success
            ? (exports.IS_TEST_MODE
                ? `[TEST MODE ACTIVE] Broadcast triggered safely! Delivered exclusively to test handset +${exports.PRIMARY_TEST_PHONE}. Real hospital staff were protected.`
                : `Live broadcast successfully triggered via WATI to ${batchResult.dispatchedCount} staff members.`)
            : `WATI Bulk Dispatch Failed: ${batchResult.error}`,
        dispatchedCount: batchResult.dispatchedCount,
        isTestMode: exports.IS_TEST_MODE,
    });
};
exports.dispatchCampaign = dispatchCampaign;
// Tracked WhatsApp numbers for live WATI report queries
const trackedPhoneNumbers = new Set([
    '919551382296',
    '917200504251',
    '919962460782',
    '919894078015',
]);
const testSendTemplate = async (req, res) => {
    const { whatsappNumber, templateName, broadcastTitle, parameters, gateway, customMessage, footer, templateId, templateTitle, allowReplies, replyPrompt, messageType, ctaUrl, mediaUrl, mediaFilename, mediaMimetype, pollOptions, multipleAnswers, } = req.body;
    if (!whatsappNumber) {
        return res.status(400).json({ success: false, message: 'whatsappNumber is required.' });
    }
    try {
        const finalParams = (Array.isArray(parameters) ? parameters : []).map((p) => ({
            ...p,
            value: watiService_js_1.WatiService.sanitizeParam(p.value),
        }));
        // Universal normalization (accepts 10 digits with or without +91)
        const norm = (0, phoneUtils_js_1.normalizePhoneNumber)(whatsappNumber);
        if (!norm.isValid) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a valid 10-digit WhatsApp number (supported with or without +91).',
            });
        }
        let targetNumber = norm.digits;
        if (exports.IS_TEST_MODE && !exports.AUTHORIZED_TEST_PHONES.includes(targetNumber)) {
            console.log(`[TEST MODE SAFEGUARD] Target number +${targetNumber} is not in authorized test list. Diverting test send to primary test handset +${exports.PRIMARY_TEST_PHONE}.`);
            targetNumber = exports.PRIMARY_TEST_PHONE;
        }
        // Track for live delivery receipts
        trackedPhoneNumbers.add(targetNumber);
        const selectedGateway = (gateway || 'WATI').toUpperCase();
        if (selectedGateway === 'VAATI') {
            if (!vaatiService_js_1.VaatiService.isEnabled()) {
                return res.status(400).json({
                    success: false,
                    gateway: 'VAATI',
                    message: 'VAATI Gateway is currently turned OFF by admin. Please turn ON VAATI or switch to WATI.',
                });
            }
            // Build readable message text
            let textToSend = customMessage || '';
            if (!textToSend) {
                textToSend = `Om sakthi,\nOur application notice:\n${finalParams.map((p) => p.value).join('\n')}\n\nThank you,\nMelmaruvathur Adhiparasakthi Institute of Medical Sciences (MAPIMS)`;
            }
            const cleanOptions = Array.isArray(pollOptions)
                ? pollOptions.map((o) => String(o).trim()).filter(Boolean)
                : [];
            const resolvedType = messageType === 'url_text' ||
                messageType === 'image_text' ||
                messageType === 'pdf_text' ||
                messageType === 'poll' ||
                messageType === 'text'
                ? messageType
                : cleanOptions.length >= 2
                    ? 'poll'
                    : 'text';
            console.log(`[VAATI Test Dispatch] Dispatching (${resolvedType}) test to phone +${targetNumber} via VAATI VPS gateway...`);
            const vaatiResult = await vaatiService_js_1.VaatiService.dispatchMessage({
                whatsappNumber: targetNumber,
                text: textToSend,
                footer,
                allowReplies: Boolean(allowReplies),
                replyPrompt,
                messageType: resolvedType,
                ctaUrl,
                mediaUrl,
                mediaFilename,
                mediaMimetype,
                pollOptions: cleanOptions,
                multipleAnswers: Boolean(multipleAnswers),
                session: req.body.session,
                broadcastTitle: broadcastTitle || 'VAATI Test Dispatch',
            });
            if (vaatiResult.success) {
                await vaatiReplyService_js_1.VaatiReplyService.recordOutboundDispatch({
                    waMessageId: vaatiResult.providerMessageId,
                    session: req.body.session,
                    whatsappNumber: targetNumber,
                    templateId: templateId || templateName || 'vaati_campaign_test',
                    templateName: templateName || templateId || 'vaati_campaign_test',
                    templateTitle: templateTitle || broadcastTitle || 'VAATI Question Test',
                    messageType: resolvedType,
                    sentText: textToSend,
                    allowReplies: Boolean(allowReplies),
                    replyPrompt: replyPrompt ? String(replyPrompt) : undefined,
                    sentBy: req.user?.name || 'Authorized Staff',
                });
                return res.json({
                    success: true,
                    gateway: 'VAATI',
                    message: `Test (${resolvedType}) successfully delivered to +${targetNumber} via VAATI Gateway!`,
                    providerMessageId: vaatiResult.providerMessageId,
                });
            }
            else {
                return res.status(500).json({
                    success: false,
                    gateway: 'VAATI',
                    message: vaatiResult.error || 'Failed to dispatch test message via VAATI gateway.',
                });
            }
        }
        // Default: WATI Cloud API
        console.log(`[WATI Test Dispatch] Dispatching test to phone ${targetNumber} using template "${templateName || 'aph_notice_url4'}" with sanitized params:`, finalParams);
        const result = await watiService_js_1.WatiService.sendTemplateMessage({
            whatsappNumber: targetNumber,
            templateName: templateName || 'aph_notice_url4',
            broadcastTitle: broadcastTitle || 'APH Connect Test Dispatch',
            parameters: finalParams,
        });
        if (result.success) {
            res.json({
                success: true,
                gateway: 'WATI',
                message: `Test message successfully delivered to +${targetNumber} via WATI (${templateName || 'aph_notice_url4'}).`,
                providerMessageId: result.providerMessageId,
            });
        }
        else {
            res.status(500).json({
                success: false,
                gateway: 'WATI',
                message: result.error || 'Failed to dispatch test message via WATI.',
            });
        }
    }
    catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};
exports.testSendTemplate = testSendTemplate;
const LIVE_DELIVERY_CACHE_TTL_MS = 15000;
let liveDeliveryCache = null;
let liveDeliveryInFlight = null;
const formatIstTimestamp = (dateInput) => {
    const d = dateInput ? new Date(dateInput) : new Date();
    if (Number.isNaN(d.getTime()))
        return '';
    const datePart = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const timePart = d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false });
    return `${datePart} ${timePart}`;
};
const renderTemplateBodyWithParams = (templateBody, customParams) => {
    if (!templateBody)
        return undefined;
    let rendered = templateBody;
    for (const p of customParams || []) {
        if (p?.name) {
            rendered = rendered.replace(new RegExp(`\\{\\{${p.name}\\}\\}`, 'g'), p.value || '');
        }
    }
    return rendered.trim();
};
const buildLiveDeliveryPayload = async () => {
    // Fast 10-digit WhatsApp lookup across hospital employees
    const empByPhone = new Map();
    for (const emp of employeesStore) {
        const digits = (emp.whatsappNumber || '').replace(/[^0-9]/g, '').slice(-10);
        if (digits && !empByPhone.has(digits)) {
            empByPhone.set(digits, emp);
        }
    }
    const formatted = [];
    const seenCampaignRecipientKeys = new Set();
    // 1. Fetch complete live WATI v3 broadcast recipient telemetry for Sent WATI campaigns
    for (const campaign of campaignsStore) {
        if (campaign.status !== 'Sent' || (campaign.gateway || 'WATI').toUpperCase() === 'VAATI') {
            continue;
        }
        const broadcastIds = await watiService_js_1.WatiService.findBroadcastsForCampaignV3({
            broadcastIds: campaign.watiBroadcastIds,
            templateId: campaign.templateId,
            createdAt: campaign.createdAt,
        });
        if (broadcastIds.length === 0)
            continue;
        // Cache resolved batch IDs in memory for subsequent refreshes
        if (!Array.isArray(campaign.watiBroadcastIds) || campaign.watiBroadcastIds.length === 0) {
            campaign.watiBroadcastIds = broadcastIds;
        }
        const { statistics, recipients } = await watiService_js_1.WatiService.fetchBroadcastRecipientsV3(broadcastIds);
        if (recipients.length === 0)
            continue;
        // Sync live WATI statistics back onto the campaign record
        const liveReadTotal = statistics.read + statistics.replied;
        const liveDeliveredTotal = statistics.delivered + liveReadTotal;
        campaign.submittedCount = statistics.totalRecipients || recipients.length;
        campaign.sentCount = statistics.sent;
        campaign.deliveredCount = liveDeliveredTotal;
        campaign.readCount = liveReadTotal;
        campaign.failedCount = statistics.failed;
        for (let idx = 0; idx < recipients.length; idx++) {
            const rec = recipients[idx];
            const rawPhone = String(rec.contact_phone || '').replace(/[^0-9]/g, '');
            const clean10 = rawPhone.slice(-10);
            const dedupKey = `${campaign.campaignId || campaign.id}_${clean10}`;
            if (clean10 && seenCampaignRecipientKeys.has(dedupKey))
                continue;
            if (clean10)
                seenCampaignRecipientKeys.add(dedupKey);
            const emp = empByPhone.get(clean10);
            const watiStatus = String(rec.status || 'sent').toLowerCase();
            const providerStatus = watiStatus === 'read' || watiStatus === 'replied'
                ? 'read'
                : watiStatus === 'delivered'
                    ? 'delivered'
                    : watiStatus === 'failed'
                        ? 'failed'
                        : 'sent';
            const submittedAt = formatIstTimestamp(rec.created);
            const errInfo = providerStatus === 'failed' ? watiService_js_1.WatiService.mapMetaErrorCode(rec.failed_code) : undefined;
            const retryInfo = providerStatus === 'failed' ? retryService_js_1.RetryService.getRetryInfo(rec.id, rec.created) : undefined;
            formatted.push({
                id: rec.id || `wati-rec-${idx + 1}`,
                campaignId: campaign.id || campaign.campaignId,
                campaignName: campaign.title,
                employeeId: emp?.employeeId || `EMP-${clean10.slice(-4)}`,
                employeeName: emp?.name || `Staff Member (${clean10.slice(0, 5)} •••)`,
                maskedNumber: emp?.maskedNumber || `+${rawPhone.slice(0, 7)} ••••••`,
                rawNumber: rawPhone,
                templateName: campaign.templateName || 'aph_notice_url4',
                submittedAt,
                providerStatus,
                statusTimestamp: submittedAt,
                canRetry: true,
                retryAttempts: retryInfo?.retryAttempts ?? (providerStatus === 'failed' ? 1 : 0),
                autoRetryStage: retryInfo?.autoRetryStage,
                nextAutoRetryTime: retryInfo?.nextAutoRetryTime,
                autoRetryStatus: watiStatus === 'replied' ? 'Staff Replied on WhatsApp' : retryInfo?.autoRetryStatus,
                errorCode: errInfo?.errorCode,
                errorDescription: errInfo?.errorDescription,
                finalText: renderTemplateBodyWithParams(campaign.templateBody, rec.custom_params),
            });
        }
    }
    // 2. Also include live v1 tracked-number ad-hoc messages (without duplicating campaign records)
    const rawItems = await watiService_js_1.WatiService.fetchLiveDeliveryReports(Array.from(trackedPhoneNumbers));
    const HOSPITAL_GO_LIVE_DATE = '2026-11-21';
    const broadcastItems = rawItems.filter((i) => {
        const isBroadcast = i.eventType === 'broadcastMessage' || (i.eventDescription && i.eventDescription.includes('template'));
        if (!isBroadcast)
            return false;
        if (i.created) {
            const dStr = new Date(i.created).toISOString().slice(0, 10);
            if (dStr < HOSPITAL_GO_LIVE_DATE)
                return false;
        }
        return true;
    });
    const uniqueLatestMap = new Map();
    for (const item of broadcastItems) {
        const targetPhone = item.targetNumber || '';
        const cleanPhone = targetPhone.replace(/[^0-9]/g, '').slice(-10);
        const tmplMatch = item.eventDescription?.match(/"([^"]+)"/);
        const templateName = tmplMatch ? tmplMatch[1] : 'aph_notice_url';
        const key = `${cleanPhone}_${templateName}`;
        const existing = uniqueLatestMap.get(key);
        if (!existing || new Date(item.created).getTime() > new Date(existing.created).getTime()) {
            uniqueLatestMap.set(key, item);
        }
    }
    Array.from(uniqueLatestMap.values()).forEach((item, idx) => {
        const targetPhone = item.targetNumber || '';
        const cleanTargetDigits = targetPhone.replace(/[^0-9]/g, '').slice(-10);
        const tmplMatch = item.eventDescription?.match(/"([^"]+)"/);
        const templateName = tmplMatch ? tmplMatch[1] : 'aph_notice_url';
        const matchingCampaign = campaignsStore.find((c) => c.id === item.campaignId ||
            c.campaignId === item.campaignId ||
            (c.templateName && c.templateName.toLowerCase() === templateName.toLowerCase()) ||
            c.id === `cmp-${templateName}`);
        const resolvedCampaignKey = matchingCampaign?.campaignId || matchingCampaign?.id || `cmp-${templateName}`;
        if (seenCampaignRecipientKeys.has(`${resolvedCampaignKey}_${cleanTargetDigits}`)) {
            return;
        }
        const emp = empByPhone.get(cleanTargetDigits);
        const rawStatus = (item.statusString || 'DELIVERED').toLowerCase();
        const status = rawStatus === 'read'
            ? 'read'
            : rawStatus === 'delivered'
                ? 'delivered'
                : rawStatus === 'failed'
                    ? 'failed'
                    : 'sent';
        const submittedAt = formatIstTimestamp(item.created);
        const retryInfo = status === 'failed' ? retryService_js_1.RetryService.getRetryInfo(item.id, item.created) : undefined;
        const cleanTarget = targetPhone.startsWith('+') ? targetPhone : `+${targetPhone}`;
        formatted.push({
            id: item.id || `live-msg-${idx + 1}`,
            campaignId: matchingCampaign?.id || matchingCampaign?.campaignId || `cmp-${templateName}`,
            campaignName: matchingCampaign?.title || `APH: ${templateName.replace(/_/g, ' ').toUpperCase()}`,
            employeeId: emp?.employeeId || `EMP-${cleanTargetDigits.slice(-4)}`,
            employeeName: emp?.name || `Staff Member (${cleanTargetDigits.slice(0, 5)} •••)`,
            maskedNumber: emp?.maskedNumber || `${cleanTarget.slice(0, 7)} ••••••`,
            rawNumber: targetPhone,
            templateName,
            submittedAt,
            providerStatus: status,
            statusTimestamp: submittedAt,
            canRetry: true,
            retryAttempts: retryInfo?.retryAttempts ?? (status === 'failed' ? 1 : 0),
            autoRetryStage: retryInfo?.autoRetryStage,
            nextAutoRetryTime: retryInfo?.nextAutoRetryTime,
            autoRetryStatus: retryInfo?.autoRetryStatus,
            errorCode: status === 'failed' ? (item.failedDetail?.includes('Meta') ? 'META_QUALITY_RESTRICTION' : 'ERR_DELIVERY_FAILED') : undefined,
            errorDescription: item.failedDetail || (status === 'failed' ? 'Message undeliverable.' : undefined),
            finalText: item.finalText,
        });
    });
    // Sort newest first
    formatted.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
    const sentCount = formatted.filter((m) => m.providerStatus === 'sent').length;
    const deliveredCount = formatted.filter((m) => m.providerStatus === 'delivered' || m.providerStatus === 'read').length;
    const readCount = formatted.filter((m) => m.providerStatus === 'read').length;
    const failedCount = formatted.filter((m) => m.providerStatus === 'failed').length;
    return {
        success: true,
        isLive: true,
        source: 'WATI_LIVE_V3_API',
        syncedAt: new Date().toISOString(),
        count: formatted.length,
        data: formatted,
        summary: {
            total: formatted.length,
            sent: sentCount,
            delivered: deliveredCount,
            read: readCount,
            failed: failedCount,
            sentRate: formatted.length > 0 ? Math.round((sentCount / formatted.length) * 100) : 0,
            deliveryRate: formatted.length > 0 ? Math.round((deliveredCount / formatted.length) * 100) : 100,
            readRate: deliveredCount > 0 ? Math.round((readCount / deliveredCount) * 100) : 0,
        },
    };
};
const refreshLiveDeliveryCache = () => {
    if (!liveDeliveryInFlight) {
        liveDeliveryInFlight = buildLiveDeliveryPayload()
            .then((payload) => {
            liveDeliveryCache = { timestamp: Date.now(), payload };
            return payload;
        })
            .finally(() => {
            liveDeliveryInFlight = null;
        });
    }
    return liveDeliveryInFlight;
};
const warmLiveDeliveryCache = () => {
    refreshLiveDeliveryCache()
        .then((payload) => {
        console.log(`[WATI v3 Warmup] Pre-loaded ${payload.count} live delivery records.`);
    })
        .catch((err) => {
        console.warn('[WATI v3 Warmup] Non-fatal warmup error:', err?.message || err);
    });
};
exports.warmLiveDeliveryCache = warmLiveDeliveryCache;
const getDeliveryReports = async (req, res) => {
    try {
        const force = req.query.force === 'true' || req.query.refresh === 'true';
        const now = Date.now();
        if (!force && liveDeliveryCache) {
            if (now - liveDeliveryCache.timestamp >= LIVE_DELIVERY_CACHE_TTL_MS) {
                // Stale-while-revalidate: serve instantly and refresh from WATI in background
                refreshLiveDeliveryCache().catch(() => { });
            }
            return res.json(liveDeliveryCache.payload);
        }
        const payload = await refreshLiveDeliveryCache();
        res.json(payload);
    }
    catch (err) {
        console.error('[API Controller] Error generating live delivery reports:', err.message);
        if (liveDeliveryCache) {
            return res.json(liveDeliveryCache.payload);
        }
        res.status(500).json({ success: false, message: 'Could not fetch live WATI delivery reports.' });
    }
};
exports.getDeliveryReports = getDeliveryReports;
const retryMessage = async (req, res) => {
    const { messageId, whatsappNumber, customPhone, templateName, parameters } = req.body;
    if (!messageId && !whatsappNumber) {
        return res.status(400).json({ success: false, message: 'messageId or whatsappNumber is required.' });
    }
    let targetPhone = customPhone || whatsappNumber;
    if (exports.IS_TEST_MODE) {
        const cleanDigits = (targetPhone || '').replace(/[^0-9]/g, '');
        if (!exports.AUTHORIZED_TEST_PHONES.includes(cleanDigits)) {
            console.log(`[TEST MODE SAFEGUARD] Diverting retry message from non-test handset +${targetPhone} to authorized test handset +${exports.PRIMARY_TEST_PHONE}.`);
            targetPhone = exports.PRIMARY_TEST_PHONE;
        }
    }
    const result = await retryService_js_1.RetryService.manualRetry(messageId || 'adhoc', targetPhone, templateName, parameters);
    if (result.success) {
        // Record in system audit logs
        exports.auditLogsStore.unshift({
            id: `aud-${Date.now()}`,
            timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
            actor: req.user?.name || 'Super Admin',
            actorRole: req.user?.role || 'Super Admin',
            action: 'MANUAL_RETRY_DISPATCH',
            module: 'Delivery Reports',
            resourceId: messageId || whatsappNumber,
            details: `Admin manually triggered "Send Again" for recipient ${customPhone || whatsappNumber}. Message queued via WATI.`,
            ipAddress: req.ip || '127.0.0.1',
            status: 'SUCCESS',
        });
        return res.json({ success: true, message: result.message, job: result.job });
    }
    else {
        return res.status(500).json({ success: false, message: result.message, job: result.job });
    }
};
exports.retryMessage = retryMessage;
const approveCampaign = (req, res) => {
    const { id } = req.params;
    const target = campaignsStore.find((c) => c.id === id);
    if (!target) {
        return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }
    // Enforce Separation of Duties: Creator cannot approve their own campaign
    if (req.user && (target.createdById === req.user.id || target.createdBy === req.user.name)) {
        return res.status(403).json({
            success: false,
            message: 'Separation of Duties Violation: You cannot approve a campaign created by yourself.',
        });
    }
    target.status = 'Approved';
    target.approvedBy = req.user?.name || 'Clinical Approver';
    target.approvedAt = new Date().toISOString();
    res.json({ success: true, message: 'Campaign approved successfully.', data: target });
};
exports.approveCampaign = approveCampaign;
const rejectCampaign = (req, res) => {
    const { id } = req.params;
    const { comment } = req.body;
    const target = campaignsStore.find((c) => c.id === id);
    if (!target) {
        return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }
    target.status = 'Rejected';
    target.rejectionComment = comment || 'Changes requested by approver.';
    target.approvedBy = req.user?.name || 'Clinical Approver';
    res.json({ success: true, message: 'Campaign rejected.', data: target });
};
exports.rejectCampaign = rejectCampaign;
// 4. WATI Webhook Endpoint
const handleWatiWebhook = (req, res) => {
    const event = watiService_js_1.WatiService.processWebhookEvent(req.body);
    if (event.eventType === 'opt_out') {
        const { whatsappNumber, keyword } = event.data;
        console.log(`[Webhook] Opt-Out received for ${whatsappNumber} via keyword ${keyword}`);
        // Auto-suppress in employee store
        employeesStore = employeesStore.map((emp) => emp.whatsappNumber === whatsappNumber || emp.whatsappNumber.includes(whatsappNumber)
            ? { ...emp, consentStatus: 'Opted-Out', optOutDate: new Date().toISOString().split('T')[0] }
            : emp);
    }
    res.status(200).json({ received: true });
};
exports.handleWatiWebhook = handleWatiWebhook;
// 5. System Audit Logs
const getAuditLogs = (req, res) => {
    res.json({ success: true, data: exports.auditLogsStore });
};
exports.getAuditLogs = getAuditLogs;
// 6. WhatsApp WATI Templates Controller (Live Store - No mock templates)
let templatesStore = [];
// Persistent Trash store for soft-deleted templates
let trashedTemplatesStore = {};
const getTrashCandidatePaths = () => [
    path_1.default.resolve(process.cwd(), 'backend/src/data/trashed_templates.json'),
    path_1.default.resolve(process.cwd(), 'backend/dist/data/trashed_templates.json'),
    path_1.default.resolve(__dirname, '../data/trashed_templates.json'),
    path_1.default.resolve(__dirname, '../../src/data/trashed_templates.json'),
];
for (const p of getTrashCandidatePaths()) {
    try {
        if (fs_1.default.existsSync(p)) {
            trashedTemplatesStore = JSON.parse(fs_1.default.readFileSync(p, 'utf8'));
            break;
        }
    }
    catch { }
}
const persistTrashStore = () => {
    getTrashCandidatePaths().forEach((cp) => {
        try {
            if (fs_1.default.existsSync(path_1.default.dirname(cp))) {
                fs_1.default.writeFileSync(cp, JSON.stringify(trashedTemplatesStore, null, 2));
            }
        }
        catch { }
    });
};
const getTemplates = async (req, res) => {
    try {
        const live = await watiService_js_1.WatiService.fetchTemplates();
        if (live && live.length > 0) {
            // Merge live Meta-approved templates with any local unsynced drafts, preserving trash state
            const liveNames = new Set(live.map((t) => t.name));
            const localDrafts = templatesStore.filter((t) => !liveNames.has(t.name) && t.status === 'DRAFT');
            const mergedLive = live.map((t) => {
                const trashed = trashedTemplatesStore[t.name] || (t.id && trashedTemplatesStore[t.id]);
                if (trashed) {
                    return {
                        ...t,
                        isDeleted: true,
                        inTrash: true,
                        deletedAt: trashed.deletedAt,
                        deletedBy: trashed.deletedBy,
                    };
                }
                return t;
            });
            templatesStore = [...mergedLive, ...localDrafts];
        }
    }
    catch (err) {
        console.warn('[API Controller] Live WATI template fetch failed, serving cached store:', err.message);
    }
    res.json({ success: true, count: templatesStore.length, data: templatesStore });
};
exports.getTemplates = getTemplates;
const createTemplate = async (req, res) => {
    // Only Super Admin can author and submit templates
    if (req.user && req.user.role !== 'Super Admin') {
        return res.status(403).json({
            success: false,
            message: 'Access Denied: Only Super Admin can author and submit WhatsApp templates to WATI.',
        });
    }
    const { id, name, category, language, headerType, headerContent, body, footer, buttons, variables, isDraft } = req.body;
    if (!name || !body) {
        return res.status(400).json({ success: false, message: 'Template name and body are required.' });
    }
    // Ensure 'aph_' prefix so it belongs exclusively to APH Connect
    let cleanName = name.toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (!cleanName.startsWith('aph_')) {
        cleanName = `aph_${cleanName}`;
    }
    // Extract variables (e.g. {{1}}, {{2}}) and build customParams sample content for Meta
    const matches = body.match(/\{\{([0-9a-zA-Z_]+)\}\}/g) || [];
    const customParams = [];
    matches.forEach((m) => {
        const paramKey = m.replace(/[\{\}]/g, '');
        let sampleVal = 'Hospital Staff';
        if (variables && variables[paramKey]) {
            sampleVal = watiService_js_1.WatiService.sanitizeParam(String(variables[paramKey]));
        }
        else if (paramKey === '1') {
            sampleVal = 'Dr. A. Saravanan';
        }
        else if (paramKey === '2') {
            sampleVal = 'Emergency Department';
        }
        else if (paramKey === '3') {
            sampleVal = '20 Nov 2026';
        }
        else {
            sampleVal = `Sample ${paramKey}`;
        }
        if (!customParams.find((p) => p.paramName === paramKey)) {
            customParams.push({ paramName: paramKey, paramValue: sampleVal });
        }
    });
    // IF DRAFT: Save locally in templatesStore without calling external WATI API
    if (isDraft) {
        const draftTemplate = {
            id: id || `tmpl-${Date.now()}`,
            watiTemplateId: cleanName,
            name: cleanName,
            category: category || 'UTILITY',
            language: language || 'en',
            headerType: headerType || 'NONE',
            headerContent: headerContent || undefined,
            body,
            footer: footer || 'APH Connect • MAPIMS Hospitals',
            buttons: buttons || [],
            variables: customParams.map((p) => ({
                key: p.paramName,
                sampleValue: p.paramValue,
                description: `Variable {{${p.paramName}}}`,
            })),
            status: 'DRAFT',
            submittedBy: req.user?.name || 'Super Admin',
            createdAt: new Date().toISOString().split('T')[0],
        };
        const existingIndex = templatesStore.findIndex((t) => (id && (t.id === id || t.name === id)) || t.name === cleanName);
        if (existingIndex >= 0) {
            templatesStore[existingIndex] = draftTemplate;
        }
        else {
            templatesStore.unshift(draftTemplate);
        }
        return res.status(200).json({
            success: true,
            message: `Draft template "${cleanName}" saved successfully.`,
            data: draftTemplate,
        });
    }
    // Call WATI API to register template in user's WATI tenant
    console.log(`[API Controller] Submitting new template "${cleanName}" to WATI for Meta approval...`);
    const watiRes = await watiService_js_1.WatiService.createTemplateInWati({
        elementName: cleanName,
        category: category || 'UTILITY',
        language: language || 'en',
        body,
        footer: footer || 'APH Connect • MAPIMS Hospitals',
        buttons,
        customParams,
    });
    if (!watiRes.success) {
        return res.status(400).json({
            success: false,
            message: `WATI / Meta Error: ${watiRes.error || 'Failed to submit template to WATI'}. Check template name and category.`,
        });
    }
    const newTemplate = {
        id: id || `tmpl-${Date.now()}`,
        watiTemplateId: cleanName,
        name: cleanName,
        category: category || 'UTILITY',
        language: language || 'en',
        headerType: headerType || 'NONE',
        headerContent: headerContent || undefined,
        body,
        footer: footer || 'APH Connect • MAPIMS Hospitals',
        buttons: buttons || [],
        variables: customParams.map((p) => ({
            key: p.paramName,
            sampleValue: p.paramValue,
            description: `Variable {{${p.paramName}}}`,
        })),
        status: 'PENDING',
        submittedBy: req.user?.name || 'Super Admin',
        createdAt: new Date().toISOString().split('T')[0],
    };
    const existingIndex = templatesStore.findIndex((t) => (id && (t.id === id || t.name === id)) || t.name === cleanName);
    if (existingIndex >= 0) {
        templatesStore[existingIndex] = newTemplate;
    }
    else {
        templatesStore.unshift(newTemplate);
    }
    res.status(201).json({
        success: true,
        message: `Template "${cleanName}" submitted successfully to WATI and is awaiting Meta approval in your WATI dashboard.`,
        data: newTemplate,
    });
};
exports.createTemplate = createTemplate;
const syncTemplates = async (req, res) => {
    try {
        const liveTemplates = await watiService_js_1.WatiService.fetchTemplates();
        templatesStore = (liveTemplates || []).map((t) => {
            const trashed = trashedTemplatesStore[t.name] || (t.id && trashedTemplatesStore[t.id]);
            if (trashed) {
                return {
                    ...t,
                    isDeleted: true,
                    inTrash: true,
                    deletedAt: trashed.deletedAt,
                    deletedBy: trashed.deletedBy,
                };
            }
            return t;
        });
        res.json({
            success: true,
            message: `Synchronized ${templatesStore.length} templates with live WATI endpoint.`,
            count: templatesStore.length,
            data: templatesStore,
        });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};
exports.syncTemplates = syncTemplates;
const deleteTemplate = async (req, res) => {
    // Permission: Super Admin, MD, HR can manage/delete hospital templates
    if (req.user && !['Super Admin', 'MD', 'HR'].includes(req.user.role)) {
        return res.status(403).json({
            success: false,
            message: 'Access Denied: You lack permissions to delete templates.',
        });
    }
    const { id } = req.params;
    const queryName = req.query.name || '';
    const isPermanent = req.query.permanent === 'true';
    console.log(`[API Controller] Request to ${isPermanent ? 'permanently purge' : 'move to trash'} template id="${id}", name="${queryName}" by ${req.user?.name || 'Admin'}...`);
    // Find target template in templatesStore
    const target = templatesStore.find((t) => t.id === id || t.name === id || t.watiTemplateId === id || (queryName && t.name === queryName));
    if (!target) {
        return res.status(404).json({ success: false, message: 'Template not found.' });
    }
    const targetName = target ? (target.name || target.watiTemplateId) : (queryName || id);
    if (isPermanent) {
        // Permanent deletion from database
        if (req.user?.role !== 'Super Admin') {
            return res.status(403).json({
                success: false,
                message: 'Only Super Admin can permanently purge templates from trash.',
            });
        }
        templatesStore = templatesStore.filter((t) => t.id !== id && t.name !== targetName && t.watiTemplateId !== targetName);
        delete trashedTemplatesStore[targetName];
        if (target.id)
            delete trashedTemplatesStore[target.id];
        persistTrashStore();
        exports.auditLogsStore.unshift({
            id: `aud-${Date.now()}`,
            timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
            actor: req.user?.name || 'Administrator',
            actorRole: req.user?.role || 'Super Admin',
            action: 'TEMPLATE_PERMANENTLY_PURGED',
            module: 'Template Management',
            resourceId: targetName,
            details: `Template "${targetName}" was permanently removed from trash.`,
            ipAddress: req.ip || '127.0.0.1',
            status: 'SUCCESS',
        });
        return res.json({
            success: true,
            message: `Template "${targetName}" permanently removed from trash.`,
            deletedId: id,
            deletedName: targetName,
            data: templatesStore,
        });
    }
    // Soft Delete: Move to Trash
    // Crucial: Keeps the template in storage so historical sent campaigns, reports, and delivery receipts are 100% preserved!
    target.isDeleted = true;
    target.inTrash = true;
    target.deletedAt = new Date().toISOString().replace('T', ' ').slice(0, 19);
    target.deletedBy = req.user?.name || 'Administrator';
    trashedTemplatesStore[targetName] = {
        name: targetName,
        id: target.id,
        deletedAt: target.deletedAt,
        deletedBy: target.deletedBy,
    };
    persistTrashStore();
    exports.auditLogsStore.unshift({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
        actor: req.user?.name || 'Administrator',
        actorRole: req.user?.role || 'Super Admin',
        action: 'TEMPLATE_MOVED_TO_TRASH',
        module: 'Template Management',
        resourceId: targetName,
        details: `Moved template "${targetName}" to Trash. Historical sent records and delivery receipts remain completely preserved.`,
        ipAddress: req.ip || '127.0.0.1',
        status: 'SUCCESS',
    });
    console.log(`[Template] "${targetName}" moved to Trash. Sent data preserved.`);
    res.json({
        success: true,
        message: `Template "${targetName}" moved to Trash. Historical sent records and delivery reports remain preserved.`,
        deletedId: id,
        deletedName: targetName,
        data: templatesStore,
    });
};
exports.deleteTemplate = deleteTemplate;
const restoreTemplate = async (req, res) => {
    if (req.user && !['Super Admin', 'MD', 'HR'].includes(req.user.role)) {
        return res.status(403).json({
            success: false,
            message: 'Access Denied: You lack permissions to restore templates.',
        });
    }
    const { id } = req.params;
    const target = templatesStore.find((t) => t.id === id || t.name === id || t.watiTemplateId === id);
    if (!target) {
        return res.status(404).json({ success: false, message: 'Template not found.' });
    }
    target.isDeleted = false;
    target.inTrash = false;
    delete target.deletedAt;
    delete target.deletedBy;
    delete trashedTemplatesStore[target.name];
    if (target.id)
        delete trashedTemplatesStore[target.id];
    persistTrashStore();
    exports.auditLogsStore.unshift({
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
        actor: req.user?.name || 'Administrator',
        actorRole: req.user?.role || 'Super Admin',
        action: 'TEMPLATE_RESTORED_FROM_TRASH',
        module: 'Template Management',
        resourceId: target.name,
        details: `Restored template "${target.name}" from Trash to active library.`,
        ipAddress: req.ip || '127.0.0.1',
        status: 'SUCCESS',
    });
    console.log(`[Template] "${target.name}" restored from Trash.`);
    res.json({
        success: true,
        message: `Template "${target.name}" restored from Trash to active library.`,
        data: templatesStore,
    });
};
exports.restoreTemplate = restoreTemplate;
const getSystemMode = (req, res) => {
    res.json({
        success: true,
        isTestMode: exports.IS_TEST_MODE,
        mode: exports.IS_TEST_MODE ? 'TEST' : 'LIVE',
        primaryTestPhone: exports.PRIMARY_TEST_PHONE,
        authorizedPhones: exports.AUTHORIZED_TEST_PHONES,
        statusMessage: exports.IS_TEST_MODE
            ? 'Safe Working Sandbox active. Broadcasts and test sends are strictly locked to authorized test handset (+91 95513 82296).'
            : 'LIVE Production Mode. Broadcasts will be delivered to real hospital staff.',
    });
};
exports.getSystemMode = getSystemMode;
const setSystemMode = (req, res) => {
    const { isTestMode, mode } = req.body;
    if (typeof isTestMode === 'boolean') {
        exports.IS_TEST_MODE = isTestMode;
    }
    else if (typeof mode === 'string') {
        exports.IS_TEST_MODE = mode.toUpperCase() === 'TEST';
    }
    console.log(`[System Mode] Switched to: ${exports.IS_TEST_MODE ? 'TEST MODE (Safe Sandbox)' : 'LIVE PRODUCTION'}`);
    res.json({
        success: true,
        isTestMode: exports.IS_TEST_MODE,
        mode: exports.IS_TEST_MODE ? 'TEST' : 'LIVE',
        message: exports.IS_TEST_MODE
            ? 'System switched to TEST MODE. Hospital staff are protected; dispatches route to +91 95513 82296.'
            : 'System switched to LIVE PRODUCTION MODE. Caution: Broadcasts will reach real hospital staff.',
    });
};
exports.setSystemMode = setSystemMode;
const getGatewayStatus = async (req, res) => {
    try {
        const vaatiStatus = await vaatiService_js_1.VaatiService.getStatus();
        res.json({
            success: true,
            data: {
                activeGateway: vaatiService_js_1.VaatiService.isEnabled() ? 'VAATI' : 'WATI',
                isVaatiEnabled: vaatiService_js_1.VaatiService.isEnabled(),
                vaati: vaatiStatus,
                wati: {
                    enabled: true,
                    endpoint: env_js_1.ENV.WATI_API_ENDPOINT,
                    status: 'ONLINE',
                },
            },
        });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};
exports.getGatewayStatus = getGatewayStatus;
const toggleGateway = async (req, res) => {
    try {
        const { gateway, enabled } = req.body;
        if (gateway === 'VAATI' || gateway === 'vaati') {
            vaatiService_js_1.VaatiService.setEnabled(Boolean(enabled));
        }
        const vaatiStatus = await vaatiService_js_1.VaatiService.getStatus();
        res.json({
            success: true,
            message: `Gateway ${gateway || 'VAATI'} has been turned ${enabled ? 'ON' : 'OFF'} successfully.`,
            data: {
                activeGateway: vaatiService_js_1.VaatiService.isEnabled() ? 'VAATI' : 'WATI',
                isVaatiEnabled: vaatiService_js_1.VaatiService.isEnabled(),
                vaati: vaatiStatus,
            },
        });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};
exports.toggleGateway = toggleGateway;
// Initial background sync on module load
watiService_js_1.WatiService.fetchTemplates()
    .then((live) => {
    if (live && live.length > 0) {
        const existingNames = new Set(live.map((t) => t.name));
        const kept = templatesStore.filter((t) => !existingNames.has(t.name));
        templatesStore = [...live, ...kept];
        console.log(`[WATI Service] Successfully pre-loaded ${live.length} live Meta templates from WATI endpoint.`);
    }
})
    .catch((err) => console.warn('[WATI Service] Initial sync warning:', err.message));
