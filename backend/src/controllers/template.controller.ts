import { Response } from 'express';
import { AuthRequest } from '../middlewares/firebase-auth.middleware';
import { templateService } from '../services/template.service';
import catchAsync from '../utils/catch-async';
import { successResponse, errorResponse } from '../api/dto/response.dto';
import { logger } from '../config/logger';

const TURFHUB_DEFAULT_TEMPLATES = [
    {
        id: "th_booking_confirmed_player_v1",
        name: "th_booking_confirmed_player_v1",
        category: "UTILITY",
        language: "en",
        status: "APPROVED",
        components: [
            { type: "HEADER", format: "TEXT", text: "Match Booking Confirmed" },
            { type: "BODY", text: "Hi! Your booking for {{2}} at {{1}} is confirmed for {{3}} at {{4}}.\n\nBooking ID: #{{5}}\nCourt: {{2}}\nAmount Paid: ₹{{6}}\n\nShow this pass at the turf counter to check in. Have a great match!" },
            { type: "FOOTER", text: "TurfHub × LoomiFlow Verified" },
            {
                type: "BUTTONS",
                buttons: [
                    { type: "URL", text: "View Match Pass", url: "https://turf-hub-nine.vercel.app/me/bookings" },
                    { type: "URL", text: "Turf Directions", url: "https://maps.google.com" }
                ]
            }
        ]
    },
    {
        id: "th_booking_confirmed_owner_v1",
        name: "th_booking_confirmed_owner_v1",
        category: "UTILITY",
        language: "en",
        status: "APPROVED",
        components: [
            { type: "HEADER", format: "TEXT", text: "New Court Booking Alert" },
            { type: "BODY", text: "New booking received for {{1}} on {{2}} at {{3}}!\n\nBooking ID: #{{4}}\nPlayer: {{5}}\nPhone: {{6}}\nPayment: ₹{{7}} (Online Confirmed)\n\nPlease ensure lighting and court are prepared on time." },
            { type: "FOOTER", text: "TurfHub Facility Suite" },
            {
                type: "BUTTONS",
                buttons: [
                    { type: "URL", text: "Open Walk-in Register", url: "https://turf-hub-k6zf.vercel.app/bookings" }
                ]
            }
        ]
    },
    {
        id: "th_team_match_pass_v1",
        name: "th_team_match_pass_v1",
        category: "UTILITY",
        language: "en",
        status: "APPROVED",
        components: [
            { type: "HEADER", format: "TEXT", text: "Match Squad Pass" },
            { type: "BODY", text: "Hey champion! {{1}} has invited you to play {{2}} at {{3}}.\n\nDate: {{4}}\nTime: {{5}}\nPitch: {{6}}\n\nTap below to confirm your spot and view turf rules & directions." },
            { type: "FOOTER", text: "Squad Lineup • TurfHub" },
            {
                type: "BUTTONS",
                buttons: [
                    { type: "URL", text: "View Match Pass", url: "https://turf-hub-nine.vercel.app/me/bookings" },
                    { type: "URL", text: "Directions on Maps", url: "https://maps.google.com" }
                ]
            }
        ]
    },
    {
        id: "th_booking_reminder_120_v1",
        name: "th_booking_reminder_120_v1",
        category: "UTILITY",
        language: "en",
        status: "APPROVED",
        components: [
            { type: "HEADER", format: "TEXT", text: "Upcoming Match Reminder" },
            { type: "BODY", text: "Warm up! Your game at {{1}} begins in {{2}} minutes ({{3}}).\n\nPitch: {{4}}\nBooking ID: #{{5}}\n\nPlease arrive 10 minutes prior for warmup and footwear checks. Have a winning match!" },
            { type: "FOOTER", text: "TurfHub Matchday Alerts" },
            {
                type: "BUTTONS",
                buttons: [
                    { type: "URL", text: "Arena Navigation", url: "https://maps.google.com" },
                    { type: "QUICK_REPLY", text: "On My Way" }
                ]
            }
        ]
    },
    {
        id: "th_booking_cancelled_player_v1",
        name: "th_booking_cancelled_player_v1",
        category: "UTILITY",
        language: "en",
        status: "APPROVED",
        components: [
            { type: "HEADER", format: "TEXT", text: "Slot Cancellation Notice" },
            { type: "BODY", text: "Your slot booking #{{1}} at {{2}} for {{3}} at {{4}} has been cancelled.\n\nRefund of ₹{{5}} has been initiated to your original payment method and will reflect within 2-4 banking days (Ref: {{6}})." },
            { type: "FOOTER", text: "TurfHub Payments" }
        ]
    },
    {
        id: "th_review_request_v1",
        name: "th_review_request_v1",
        category: "UTILITY",
        language: "en",
        status: "APPROVED",
        components: [
            { type: "HEADER", format: "TEXT", text: "Rate Your Turf Experience" },
            { type: "BODY", text: "Thanks for playing at {{1}}! How was the pitch surface, bounce, and stadium lighting?\n\nLeave a quick 30-second review to help fellow players and earn 50 TurfCoins on your next game!" },
            { type: "FOOTER", text: "TurfHub Player Community" },
            {
                type: "BUTTONS",
                buttons: [
                    { type: "URL", text: "Rate Pitch and Review", url: "https://turf-hub-nine.vercel.app/me/reviews" }
                ]
            }
        ]
    }
];

// ─── List Templates ─────────────────────────────────────────────────────────

export const getTemplates = catchAsync(async (req: AuthRequest, res: Response) => {
    const factoryId = req.user?.factoryId;
    if (!factoryId) return res.status(401).json(errorResponse('Unauthorized', 'UNAUTHORIZED'));

    const { status, category, name, limit, after } = req.query;

    try {
        const result = await templateService.getTemplates(factoryId, {
            status: status as string,
            category: category as string,
            name: name as string,
            limit: limit ? parseInt(limit as string) : undefined,
            after: after as string,
        });
        const liveTemplates = result?.templates || [];
        const liveNames = new Set(liveTemplates.map((t: any) => t.name));
        const merged = [...liveTemplates, ...TURFHUB_DEFAULT_TEMPLATES.filter(d => !liveNames.has(d.name))];
        res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.status(200).json(successResponse({ templates: merged, paging: result.paging }));
    } catch (error) {
        logger.warn(`[getTemplates] Falling back to default arena templates: ${(error as Error).message}`);
        res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.status(200).json(successResponse({ templates: TURFHUB_DEFAULT_TEMPLATES }));
    }
});

// ─── Get Single Template ────────────────────────────────────────────────────

export const getTemplate = catchAsync(async (req: AuthRequest, res: Response) => {
    const factoryId = req.user?.factoryId;
    if (!factoryId) return res.status(401).json(errorResponse('Unauthorized', 'UNAUTHORIZED'));

    const { id } = req.params;

    try {
        const template = await templateService.getTemplate(factoryId, id);
        res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.status(200).json(successResponse(template));
    } catch (error) {
        res.status(404).json(errorResponse((error as Error).message));
    }
});

// ─── Create Template ────────────────────────────────────────────────────────

export const createTemplate = catchAsync(async (req: AuthRequest, res: Response) => {
    const factoryId = req.user?.factoryId;
    if (!factoryId) return res.status(401).json(errorResponse('Unauthorized', 'UNAUTHORIZED'));

    const { name, category, language, components, allow_category_change } = req.body;

    if (!name || !category || !language || !components) {
        return res.status(400).json(errorResponse('Missing required fields: name, category, language, components'));
    }

    // Validate template name (lowercase alphanumeric and underscores only)
    if (!/^[a-z0-9_]+$/.test(name)) {
        return res.status(400).json(errorResponse('Template name must contain only lowercase letters, numbers, and underscores'));
    }

    try {
        const result = await templateService.createTemplate(factoryId, {
            name,
            category,
            language,
            components,
            allow_category_change,
        });
        res.status(201).json(successResponse(result));
    } catch (error) {
        res.status(400).json(errorResponse((error as Error).message));
    }
});

// ─── Update Template ────────────────────────────────────────────────────────

export const updateTemplate = catchAsync(async (req: AuthRequest, res: Response) => {
    const factoryId = req.user?.factoryId;
    if (!factoryId) return res.status(401).json(errorResponse('Unauthorized', 'UNAUTHORIZED'));

    const { id } = req.params;
    const { components, category } = req.body;

    try {
        const result = await templateService.updateTemplate(factoryId, id, { components, category });
        res.status(200).json(successResponse(result));
    } catch (error) {
        res.status(400).json(errorResponse((error as Error).message));
    }
});

// ─── Delete Template ────────────────────────────────────────────────────────

export const deleteTemplate = catchAsync(async (req: AuthRequest, res: Response) => {
    const factoryId = req.user?.factoryId;
    if (!factoryId) return res.status(401).json(errorResponse('Unauthorized', 'UNAUTHORIZED'));

    const { name } = req.params;

    if (!name) {
        return res.status(400).json(errorResponse('Template name is required'));
    }

    try {
        const result = await templateService.deleteTemplate(factoryId, name);
        res.status(200).json(successResponse(result));
    } catch (error) {
        res.status(400).json(errorResponse((error as Error).message));
    }
});

// ─── Send Template (Single) ─────────────────────────────────────────────────

export const sendTemplate = catchAsync(async (req: AuthRequest, res: Response) => {
    const factoryId = req.user?.factoryId;
    if (!factoryId) return res.status(401).json(errorResponse('Unauthorized', 'UNAUTHORIZED'));

    const { to, templateName, languageCode, components, templateContent } = req.body;

    if (!to || !templateName || !languageCode) {
        return res.status(400).json(errorResponse('Missing required fields: to, templateName, languageCode'));
    }

    try {
        const result = await templateService.sendTemplate(factoryId, {
            to,
            templateName,
            languageCode,
            components,
            templateContent,
        });
        res.status(200).json(successResponse(result));
    } catch (error) {
        logger.error(`Error sending template: ${(error as Error).message}`);
        res.status(400).json(errorResponse((error as Error).message));
    }
});

// ─── Bulk Send Template ─────────────────────────────────────────────────────

export const bulkSendTemplate = catchAsync(async (req: AuthRequest, res: Response) => {
    const factoryId = req.user?.factoryId;
    if (!factoryId) return res.status(401).json(errorResponse('Unauthorized', 'UNAUTHORIZED'));

    const { templateName, languageCode, components, targetType, templateContent } = req.body;

    if (!templateName || !languageCode || !targetType) {
        return res.status(400).json(errorResponse('Missing required fields: templateName, languageCode, targetType'));
    }

    try {
        const result = await templateService.bulkSendTemplate(factoryId, {
            templateName,
            languageCode,
            components,
            targetType,
            templateContent,
        });
        res.status(201).json(successResponse(result));
    } catch (error) {
        res.status(400).json(errorResponse((error as Error).message));
    }
});
