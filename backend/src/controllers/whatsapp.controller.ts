import { Response } from 'express';
import { AuthRequest } from '../middlewares/firebase-auth.middleware';
import { whatsappService } from '../services/whatsapp.service';
import { templateService } from '../services/template.service';
import catchAsync from '../utils/catch-async';
import { successResponse, errorResponse } from '../api/dto/response.dto';
import prisma from '../config/database';
import { encrypt, decrypt } from '../utils/crypto.util';
import crypto from 'crypto';

/**
 * Verify WhatsApp credentials before saving
 */
export const verifyWhatsApp = catchAsync(async (req: AuthRequest, res: Response) => {
    const { phoneNumberId, accessToken } = req.body;

    if (!phoneNumberId || !accessToken) {
        return res.status(400).json(errorResponse('Phone Number ID and Access Token are required'));
    }

    const result = await whatsappService.verifyConnection(phoneNumberId, accessToken);
    res.status(200).json(successResponse(result));
});

/**
 * Save WhatsApp credentials and mark factory as connected
 */
export const connectWhatsApp = catchAsync(async (req: AuthRequest, res: Response) => {
    const factoryId = req.user?.factoryId;
    if (!factoryId) return res.status(401).json(errorResponse('Unauthorized'));

    const { phoneNumberId, accessToken, whatsappNumber, whatsappBusinessAccountId } = req.body;

    if (!phoneNumberId || !accessToken || !whatsappBusinessAccountId) {
        return res.status(400).json(errorResponse('Phone Number ID, Access Token, and Business Account ID are required'));
    }

    // Verify credentials first
    const verification = await whatsappService.verifyConnection(phoneNumberId, accessToken);
    if (!verification.success) {
        return res.status(400).json(errorResponse(verification.error || 'Invalid credentials'));
    }

    // Try to auto-discover the true WABA ID if user entered Business Portfolio ID
    let finalWabaId = whatsappBusinessAccountId;
    try {
        const discovered = await templateService.discoverRealWABAId(accessToken, phoneNumberId, whatsappBusinessAccountId);
        if (discovered) {
            finalWabaId = discovered;
        }
    } catch (e) { }

    // Generate a unique verify token for this factory's webhook
    const verifyToken = `lf_${crypto.randomBytes(16).toString('hex')}`;

    await prisma.factory.update({
        where: { id: factoryId },
        data: {
            whatsappPhoneNumberId: phoneNumberId,
            whatsappBusinessAccountId: finalWabaId,
            whatsappAccessToken: encrypt(accessToken),
            whatsappNumber: whatsappNumber || verification.phoneNumber || null,
            whatsappVerifyToken: verifyToken,
            isWhatsappConnected: true,
        },
    });

    res.status(200).json(successResponse({
        connected: true,
        phoneNumber: whatsappNumber || verification.phoneNumber,
        verifyToken,
        wabaId: finalWabaId,
    }));
});

/**
 * Auto-detect and fix WhatsApp Business Account ID (WABA) from Meta
 */
export const autoDetectWaba = catchAsync(async (req: AuthRequest, res: Response) => {
    const factoryId = req.user?.factoryId;
    if (!factoryId) return res.status(401).json(errorResponse('Unauthorized'));

    const factory = await prisma.factory.findUnique({
        where: { id: factoryId },
        select: {
            id: true,
            whatsappAccessToken: true,
            whatsappPhoneNumberId: true,
            whatsappBusinessAccountId: true,
        },
    });

    if (!factory || !factory.whatsappAccessToken) {
        return res.status(400).json(errorResponse('WhatsApp is not connected for this factory'));
    }

    const accessToken = decrypt(factory.whatsappAccessToken);
    const discovered = await templateService.discoverRealWABAId(
        accessToken,
        factory.whatsappPhoneNumberId,
        factory.whatsappBusinessAccountId
    );

    if (!discovered) {
        return res.status(404).json(errorResponse('Could not auto-detect WhatsApp Business Account ID from Meta. Please find your WABA ID in Meta Developers under WhatsApp -> API Setup.'));
    }

    await prisma.factory.update({
        where: { id: factoryId },
        data: { whatsappBusinessAccountId: discovered },
    });

    res.status(200).json(successResponse({
        discoveredWabaId: discovered,
        previousId: factory.whatsappBusinessAccountId,
        updated: true,
        message: `Successfully detected and updated WhatsApp Business Account ID to ${discovered}`,
    }));
});

/**
 * Update WhatsApp Business Account ID (WABA)
 */
export const updateWabaId = catchAsync(async (req: AuthRequest, res: Response) => {
    const factoryId = req.user?.factoryId;
    if (!factoryId) return res.status(401).json(errorResponse('Unauthorized'));

    const { whatsappBusinessAccountId } = req.body;
    if (!whatsappBusinessAccountId || typeof whatsappBusinessAccountId !== 'string') {
        return res.status(400).json(errorResponse('whatsappBusinessAccountId is required'));
    }

    const trimmed = whatsappBusinessAccountId.trim();
    await prisma.factory.update({
        where: { id: factoryId },
        data: { whatsappBusinessAccountId: trimmed },
    });

    res.status(200).json(successResponse({
        whatsappBusinessAccountId: trimmed,
        message: 'WhatsApp Business Account ID updated successfully',
    }));
});

/**
 * Get WhatsApp connection status
 */
export const getWhatsAppStatus = catchAsync(async (req: AuthRequest, res: Response) => {
    const factoryId = req.user?.factoryId;
    if (!factoryId) return res.status(401).json(errorResponse('Unauthorized'));

    const factory = await prisma.factory.findUnique({
        where: { id: factoryId },
        select: {
            isWhatsappConnected: true,
            whatsappNumber: true,
            whatsappPhoneNumberId: true,
            whatsappBusinessAccountId: true,
            whatsappVerifyToken: true,
        },
    });

    if (!factory) return res.status(404).json(errorResponse('Factory not found'));

    res.status(200).json(successResponse({
        connected: factory.isWhatsappConnected,
        phoneNumber: factory.whatsappNumber,
        phoneNumberId: factory.whatsappPhoneNumberId,
        businessAccountId: factory.whatsappBusinessAccountId,
        verifyToken: factory.whatsappVerifyToken,
    }));
});

/**
 * Disconnect WhatsApp
 */
export const disconnectWhatsApp = catchAsync(async (req: AuthRequest, res: Response) => {
    const factoryId = req.user?.factoryId;
    if (!factoryId) return res.status(401).json(errorResponse('Unauthorized'));

    await prisma.factory.update({
        where: { id: factoryId },
        data: {
            whatsappPhoneNumberId: null,
            whatsappAccessToken: null,
            whatsappNumber: null,
            whatsappBusinessAccountId: null,
            whatsappVerifyToken: null,
            isWhatsappConnected: false,
        },
    });

    res.status(200).json(successResponse({ connected: false }));
});
