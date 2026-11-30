'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
    CheckCircle2, 
    XCircle, 
    Loader2, 
    Copy, 
    Check, 
    Wifi, 
    WifiOff, 
    ExternalLink, 
    ShieldCheck, 
    Radio,
    AlertTriangle,
    HelpCircle,
    ChevronDown,
    ChevronUp,
    PlayCircle,
    Terminal,
    Sparkles
} from "lucide-react";

const BACKEND_BASE = process.env.NEXT_PUBLIC_API_URL || 'https://whatsappapi.lfvs.in';
const API_BASE = `${BACKEND_BASE}/api/v1/whatsapp`;
const WEBHOOK_URL = `${BACKEND_BASE}/api/v1/webhook`;

function getCookie(name: string) {
    if (typeof document === 'undefined') return '';
    const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
    return match ? match[2] : '';
}

export default function WhatsAppPage() {
    const [phoneNumberId, setPhoneNumberId] = useState('');
    const [whatsappBusinessAccountId, setWhatsappBusinessAccountId] = useState('');
    const [accessToken, setAccessToken] = useState('');
    const [whatsappNumber, setWhatsappNumber] = useState('');
    const [isConnected, setIsConnected] = useState(false);
    const [connectedNumber, setConnectedNumber] = useState('');
    const [connectedPhoneNumberId, setConnectedPhoneNumberId] = useState('');
    const [connectedBusinessAccountId, setConnectedBusinessAccountId] = useState('');
    const [connectedVerifyToken, setConnectedVerifyToken] = useState('');
    const [isVerifying, setIsVerifying] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [isDisconnecting, setIsDisconnecting] = useState(false);
    const [isTestingWebhook, setIsTestingWebhook] = useState(false);
    const [webhookTestResult, setWebhookTestResult] = useState<{
        success: boolean;
        httpStatus?: number;
        challengeSent?: string;
        challengeReceived?: string;
        testedUrl: string;
        message: string;
        details?: string;
    } | null>(null);
    const [showTroubleshooter, setShowTroubleshooter] = useState(false);
    const [customTestUrl, setCustomTestUrl] = useState('');
    const [showCustomTester, setShowCustomTester] = useState(false);
    const [copiedAll, setCopiedAll] = useState(false);
    const [verifyResult, setVerifyResult] = useState<{ success: boolean; phoneNumber?: string; error?: string } | null>(null);
    const [loading, setLoading] = useState(true);
    const [copied, setCopied] = useState(false);
    const [copiedToken, setCopiedToken] = useState(false);

    // WABA Auto-detection & manual edit states
    const [isDetectingWaba, setIsDetectingWaba] = useState(false);
    const [isEditingWaba, setIsEditingWaba] = useState(false);
    const [editWabaValue, setEditWabaValue] = useState('');
    const [wabaFeedback, setWabaFeedback] = useState<{ success: boolean; message: string } | null>(null);

    const webhookUrl = WEBHOOK_URL;

    const handleAutoDetectWaba = async () => {
        setIsDetectingWaba(true);
        setWabaFeedback(null);
        try {
            const res = await fetch(`${API_BASE}/detect-waba`, {
                method: 'POST',
                headers: getHeaders(),
            });
            const data = await res.json();
            if (data.success && data.data?.discoveredWabaId) {
                setConnectedBusinessAccountId(data.data.discoveredWabaId);
                setWabaFeedback({
                    success: true,
                    message: `Auto-detected WABA ID: ${data.data.discoveredWabaId}`,
                });
            } else {
                setWabaFeedback({
                    success: false,
                    message: data.error?.message || 'Could not auto-detect WABA ID. Please copy it from Meta Developers → WhatsApp → API Setup.',
                });
            }
        } catch (e: any) {
            setWabaFeedback({
                success: false,
                message: 'Auto-detection failed: ' + e.message,
            });
        } finally {
            setIsDetectingWaba(false);
        }
    };

    const handleSaveWabaId = async () => {
        if (!editWabaValue.trim()) return;
        setIsDetectingWaba(true);
        setWabaFeedback(null);
        try {
            const res = await fetch(`${API_BASE}/waba`, {
                method: 'PATCH',
                headers: getHeaders(),
                body: JSON.stringify({ whatsappBusinessAccountId: editWabaValue.trim() }),
            });
            const data = await res.json();
            if (data.success) {
                setConnectedBusinessAccountId(editWabaValue.trim());
                setIsEditingWaba(false);
                setWabaFeedback({
                    success: true,
                    message: 'WABA ID updated successfully!',
                });
            } else {
                setWabaFeedback({
                    success: false,
                    message: data.error?.message || 'Failed to update WABA ID',
                });
            }
        } catch (e: any) {
            setWabaFeedback({
                success: false,
                message: e.message,
            });
        } finally {
            setIsDetectingWaba(false);
        }
    };

    const getHeaders = () => ({
        'Authorization': `Bearer ${getCookie('accessToken')}`,
        'Content-Type': 'application/json',
    });

    useEffect(() => {
        fetchStatus();
    }, []);

    const fetchStatus = async () => {
        try {
            const res = await fetch(`${API_BASE}/status`, { headers: getHeaders() });
            const data = await res.json();
            if (data.success && data.data) {
                setIsConnected(data.data.connected);
                setConnectedNumber(data.data.phoneNumber || '');
                setConnectedPhoneNumberId(data.data.phoneNumberId || '');
                setConnectedBusinessAccountId(data.data.businessAccountId || '');
                setConnectedVerifyToken(data.data.verifyToken || '');
            }
        } catch (e) {
            console.log('Failed to fetch status:', e);
        } finally {
            setLoading(false);
        }
    };

    const handleVerify = async () => {
        setIsVerifying(true);
        setVerifyResult(null);
        try {
            const res = await fetch(`${API_BASE}/verify`, {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({ phoneNumberId, accessToken }),
            });
            const data = await res.json();
            setVerifyResult(data.data);
        } catch (e) {
            setVerifyResult({ success: false, error: 'Network error' });
        } finally {
            setIsVerifying(false);
        }
    };

    const handleConnect = async () => {
        setIsConnecting(true);
        try {
            const res = await fetch(`${API_BASE}/connect`, {
                method: 'PUT',
                headers: getHeaders(),
                body: JSON.stringify({ phoneNumberId, whatsappBusinessAccountId, accessToken, whatsappNumber }),
            });
            const data = await res.json();
            if (data.success) {
                setIsConnected(true);
                setConnectedNumber(data.data.phoneNumber || whatsappNumber);
                setConnectedPhoneNumberId(phoneNumberId);
                setConnectedBusinessAccountId(whatsappBusinessAccountId);
                setConnectedVerifyToken(data.data.verifyToken || '');
                setPhoneNumberId('');
                setWhatsappBusinessAccountId('');
                setAccessToken('');
                setWhatsappNumber('');
                setVerifyResult(null);
            }
        } catch (e) {
            console.log('Connection failed:', e);
        } finally {
            setIsConnecting(false);
        }
    };

    const handleDisconnect = async () => {
        if (!confirm('Are you sure? This will stop all WhatsApp messaging for your factory.')) return;
        setIsDisconnecting(true);
        try {
            await fetch(`${API_BASE}/disconnect`, { method: 'POST', headers: getHeaders() });
            setIsConnected(false);
            setConnectedNumber('');
            setConnectedPhoneNumberId('');
            setConnectedBusinessAccountId('');
            setConnectedVerifyToken('');
        } catch (e) {
            console.log('Disconnect failed:', e);
        } finally {
            setIsDisconnecting(false);
        }
    };

    const handleCopyWebhook = () => {
        navigator.clipboard.writeText(webhookUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleCopyVerifyToken = () => {
        navigator.clipboard.writeText(connectedVerifyToken);
        setCopiedToken(true);
        setTimeout(() => setCopiedToken(false), 2000);
    };

    const handleCopyAll = () => {
        const text = `Callback URL: ${webhookUrl}\nVerify Token: ${connectedVerifyToken}`;
        navigator.clipboard.writeText(text);
        setCopiedAll(true);
        setTimeout(() => setCopiedAll(false), 2000);
    };

    const handleTestWebhook = async (urlToTest?: string) => {
        const token = connectedVerifyToken;
        if (!token) return;

        const targetUrl = (urlToTest || customTestUrl || webhookUrl).trim();
        setIsTestingWebhook(true);
        setWebhookTestResult(null);

        // Pre-flight check: common error detection
        if (targetUrl.includes(':8000')) {
            setWebhookTestResult({
                success: false,
                testedUrl: targetUrl,
                message: '❌ Invalid Port Detected (:8000)',
                details: 'Port 8000 is blocked on cloud/Vercel hosting and cannot be reached by Meta servers. Meta requires standard HTTPS (port 443). Please remove ":8000" and use the official URL: ' + webhookUrl,
            });
            setIsTestingWebhook(false);
            return;
        }

        try {
            const challenge = `meta_challenge_${Date.now()}`;
            const params = new URLSearchParams({
                'hub.mode': 'subscribe',
                'hub.verify_token': token,
                'hub.challenge': challenge,
            });

            const fullUrl = `${targetUrl}?${params.toString()}`;
            let res: Response;
            let text: string;

            try {
                res = await fetch(fullUrl, { method: 'GET' });
                text = await res.text();
            } catch (err: any) {
                // If direct fetch to backend failed (e.g. browser CORS or network), try same-origin proxy
                if (targetUrl === webhookUrl) {
                    const fallbackUrl = `/api/v1/webhook?${params.toString()}`;
                    res = await fetch(fallbackUrl, { method: 'GET' });
                    text = await res.text();
                } else {
                    throw err;
                }
            }

            if (res.ok && text.trim() === challenge) {
                setWebhookTestResult({
                    success: true,
                    httpStatus: res.status,
                    challengeSent: challenge,
                    challengeReceived: text.trim(),
                    testedUrl: targetUrl,
                    message: '✅ Webhook Verified Successfully (HTTP 200 OK)',
                    details: 'The backend responded correctly with the challenge string. Meta will accept this Callback URL and Verify Token! You can now click "Verify and save" in Meta.',
                });
            } else if (res.status === 403) {
                setWebhookTestResult({
                    success: false,
                    httpStatus: 403,
                    testedUrl: targetUrl,
                    message: '❌ Verify Token Mismatch (HTTP 403 Forbidden)',
                    details: `The server rejected the token. Make sure the token entered in Meta matches your factory token: "${token}".`,
                });
            } else if (res.status === 404) {
                setWebhookTestResult({
                    success: false,
                    httpStatus: 404,
                    testedUrl: targetUrl,
                    message: '❌ Endpoint Not Found (HTTP 404)',
                    details: 'The endpoint does not exist at this URL. Make sure the path ends with "/api/v1/webhook".',
                });
            } else {
                setWebhookTestResult({
                    success: false,
                    httpStatus: res.status,
                    testedUrl: targetUrl,
                    message: `❌ Unexpected Response: HTTP ${res.status}`,
                    details: `Server returned: ${text.substring(0, 150)}`,
                });
            }
        } catch (e: any) {
            setWebhookTestResult({
                success: false,
                testedUrl: targetUrl,
                message: '❌ Network / Connection Failed',
                details: 'Unable to reach the server. If you included a custom port like :8000 or an invalid domain, Meta will also fail with "The callback URL or verify token couldn\'t be validated". Use ' + webhookUrl,
            });
        } finally {
            setIsTestingWebhook(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="w-8 h-8 animate-spin text-green-500" />
            </div>
        );
    }

    return (
        <div className="p-6 md:p-10 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-gray-900 flex items-center gap-3">
                    <div className="p-2 bg-gradient-to-tr from-green-500 to-emerald-400 rounded-xl shadow-inner shadow-white/20 ring-1 ring-black/5">
                        <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                        </svg>
                    </div>
                    WhatsApp Connection
                </h1>
                <p className="text-gray-500 mt-2 text-lg">
                    Connect your WhatsApp Business number to send and receive messages directly.
                </p>
            </div>

            {/* Connection Status */}
            <Card className={`border-2 transition-all duration-300 ${isConnected ? 'border-green-200 bg-green-50/30' : 'border-gray-200 bg-white'}`}>
                <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            {isConnected ? (
                                <div className="p-3 bg-green-100 rounded-full">
                                    <Wifi className="w-6 h-6 text-green-600" />
                                </div>
                            ) : (
                                <div className="p-3 bg-gray-100 rounded-full">
                                    <WifiOff className="w-6 h-6 text-gray-400" />
                                </div>
                            )}
                            <div>
                                <h3 className={`text-lg font-semibold ${isConnected ? 'text-green-800' : 'text-gray-700'}`}>
                                    {isConnected ? 'Connected' : 'Not Connected'}
                                </h3>
                                {isConnected ? (
                                    <p className="text-sm text-green-600">
                                        Number: {connectedNumber || connectedPhoneNumberId} — Receiving & sending messages
                                    </p>
                                ) : (
                                    <p className="text-sm text-gray-500">
                                        Configure your Meta WhatsApp Business API credentials below
                                    </p>
                                )}
                            </div>
                        </div>
                        {isConnected && (
                            <Button
                                variant="outline"
                                className="text-red-600 border-red-200 hover:bg-red-50"
                                onClick={handleDisconnect}
                                disabled={isDisconnecting}
                            >
                                {isDisconnecting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                                Disconnect
                            </Button>
                        )}
                    </div>

                    {/* Show connected credentials */}
                    {isConnected && (
                        <>
                            <div className="mt-6 pt-4 border-t border-green-200 grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Phone Number ID</label>
                                <p className="font-mono text-sm text-gray-800 bg-white/60 rounded px-3 py-2 border border-green-100">{connectedPhoneNumberId || '—'}</p>
                            </div>
                            <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">WhatsApp Business Account (WABA) ID</label>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={handleAutoDetectWaba}
                                            disabled={isDetectingWaba}
                                            className="text-[11px] text-emerald-700 hover:text-emerald-900 font-semibold flex items-center gap-1 hover:underline disabled:opacity-50"
                                        >
                                            {isDetectingWaba ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                                            Auto-Detect
                                        </button>
                                        <span className="text-gray-300">|</span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditWabaValue(connectedBusinessAccountId);
                                                setIsEditingWaba(!isEditingWaba);
                                            }}
                                            className="text-[11px] text-blue-700 hover:text-blue-900 font-medium hover:underline"
                                        >
                                            {isEditingWaba ? 'Cancel' : 'Edit'}
                                        </button>
                                    </div>
                                </div>
                                {isEditingWaba ? (
                                    <div className="flex items-center gap-2 mt-1">
                                        <Input
                                            value={editWabaValue}
                                            onChange={(e) => setEditWabaValue(e.target.value)}
                                            placeholder="Enter your 15-16 digit WABA ID"
                                            className="font-mono text-xs h-9 bg-white"
                                        />
                                        <Button
                                            size="sm"
                                            onClick={handleSaveWabaId}
                                            disabled={isDetectingWaba || !editWabaValue.trim()}
                                            className="h-9 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                                        >
                                            Save
                                        </Button>
                                    </div>
                                ) : (
                                    <p className="font-mono text-sm text-gray-800 bg-white/60 rounded px-3 py-2 border border-green-100">{connectedBusinessAccountId || '—'}</p>
                                )}
                                {wabaFeedback && (
                                    <p className={`text-[11px] mt-1 ${wabaFeedback.success ? 'text-emerald-700 font-medium' : 'text-red-600'}`}>
                                        {wabaFeedback.message}
                                    </p>
                                )}
                                <p className="text-[11px] text-gray-400">Must be your WABA ID from Meta (WhatsApp → API Setup), not your Business Portfolio ID.</p>
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Webhook URL</label>
                                <div className="flex items-center gap-2">
                                    <p className="font-mono text-sm text-gray-800 bg-white/60 rounded px-3 py-2 border border-green-100 flex-1 truncate">{webhookUrl}</p>
                                    <Button variant="outline" size="icon" onClick={handleCopyWebhook} className="flex-shrink-0">
                                        {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                                    </Button>
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Webhook Verify Token</label>
                                <div className="flex items-center gap-2">
                                    <p className="font-mono text-sm text-gray-800 bg-white/60 rounded px-3 py-2 border border-green-100 flex-1 truncate">{connectedVerifyToken || '—'}</p>
                                    {connectedVerifyToken && (
                                        <Button variant="outline" size="icon" onClick={handleCopyVerifyToken} className="flex-shrink-0">
                                            {copiedToken ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                                        </Button>
                                    )}
                                </div>
                                <p className="text-xs text-gray-400">Use this token in Meta&apos;s webhook verification field.</p>
                            </div>
                        </div>

                        {/* Dedicated Webhook Verification & Troubleshooting Section */}
                        <div className="mt-6 pt-5 border-t border-green-200/80 space-y-4">
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white/70 rounded-xl p-4 border border-green-200 shadow-sm">
                                <div>
                                    <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                                        <ShieldCheck className="w-4 h-4 text-green-600" />
                                        Meta Webhook Validation
                                    </h4>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        Test and confirm your Callback URL and Verify Token will be accepted by Meta Developers.
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                                    <Button
                                        size="sm"
                                        onClick={() => handleTestWebhook(webhookUrl)}
                                        disabled={isTestingWebhook || !connectedVerifyToken}
                                        className="bg-green-600 hover:bg-green-700 text-white shadow-sm flex items-center gap-1.5 flex-1 sm:flex-none justify-center"
                                    >
                                        {isTestingWebhook ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                            <PlayCircle className="w-3.5 h-3.5" />
                                        )}
                                        Test Webhook Validation
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => setShowTroubleshooter(!showTroubleshooter)}
                                        className={`flex items-center gap-1.5 flex-1 sm:flex-none justify-center border-amber-300 text-amber-900 hover:bg-amber-100 ${showTroubleshooter ? 'bg-amber-100' : 'bg-amber-50'}`}
                                    >
                                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                        Fix Meta Error
                                        {showTroubleshooter ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                    </Button>
                                </div>
                            </div>

                            {/* Live Test Result Banner */}
                            {webhookTestResult && (
                                <div className={`p-4 rounded-xl border transition-all animate-in fade-in duration-200 ${webhookTestResult.success ? 'bg-emerald-50 border-emerald-300 text-emerald-950' : 'bg-rose-50 border-rose-300 text-rose-950'}`}>
                                    <div className="flex items-start gap-3">
                                        {webhookTestResult.success ? (
                                            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                                        ) : (
                                            <XCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                                        )}
                                        <div className="space-y-1.5 flex-1 text-sm">
                                            <div className="flex items-center justify-between">
                                                <span className="font-semibold">{webhookTestResult.message}</span>
                                                {webhookTestResult.httpStatus && (
                                                    <span className={`text-xs px-2 py-0.5 rounded-full font-mono font-medium ${webhookTestResult.success ? 'bg-emerald-200 text-emerald-800' : 'bg-rose-200 text-rose-800'}`}>
                                                        HTTP {webhookTestResult.httpStatus}
                                                    </span>
                                                )}
                                            </div>
                                            {webhookTestResult.details && (
                                                <p className="text-xs text-gray-700 leading-relaxed">
                                                    {webhookTestResult.details}
                                                </p>
                                            )}
                                            <div className="text-[11px] font-mono text-gray-500 pt-1.5 border-t border-black/5 flex flex-wrap gap-x-4">
                                                <span>Tested: <span className="font-semibold text-gray-700">{webhookTestResult.testedUrl}</span></span>
                                                {webhookTestResult.challengeSent && (
                                                    <span>Challenge Match: <span className="text-emerald-700 font-semibold">100% Valid</span></span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Dedicated Troubleshooter Guide for Meta Error */}
                            {showTroubleshooter && (
                                <div className="p-5 rounded-xl border border-amber-300 bg-amber-50/80 text-amber-950 space-y-4 animate-in fade-in duration-200">
                                    <div className="flex items-start gap-3">
                                        <div className="p-2 bg-amber-100 rounded-lg text-amber-700">
                                            <HelpCircle className="w-5 h-5" />
                                        </div>
                                        <div className="flex-1">
                                            <h5 className="font-semibold text-sm text-gray-900">
                                                Fix: &ldquo;The callback URL or verify token couldn&apos;t be validated. Please verify the provided information or try again later.&rdquo;
                                            </h5>
                                            <p className="text-xs text-gray-600 mt-1">
                                                Meta displays this error when its verification request times out or receives a rejected response. Follow these 3 steps to fix it immediately:
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                                        <div className="p-3 bg-white rounded-lg border border-amber-200 shadow-sm space-y-1.5">
                                            <div className="font-bold text-red-600 flex items-center gap-1.5">
                                                <XCircle className="w-3.5 h-3.5" /> 1. Remove &ldquo;:8000&rdquo; Port
                                            </div>
                                            <p className="text-gray-600">
                                                Never enter <code className="bg-red-50 text-red-700 font-mono px-1 py-0.5 rounded border border-red-200">:8000</code> in Meta. Cloud hosts block port 8000, causing Meta to timeout. Meta requires HTTPS port 443.
                                            </p>
                                        </div>

                                        <div className="p-3 bg-white rounded-lg border border-amber-200 shadow-sm space-y-1.5">
                                            <div className="font-bold text-blue-600 flex items-center gap-1.5">
                                                <CheckCircle2 className="w-3.5 h-3.5" /> 2. Use Correct API URL
                                            </div>
                                            <p className="text-gray-600">
                                                Paste this exact Backend Callback URL into Meta:
                                                <span className="block font-mono text-[11px] font-semibold text-gray-800 mt-1 bg-gray-50 p-1 rounded border border-gray-200 select-all break-all">{webhookUrl}</span>
                                            </p>
                                        </div>

                                        <div className="p-3 bg-white rounded-lg border border-amber-200 shadow-sm space-y-1.5">
                                            <div className="font-bold text-emerald-600 flex items-center gap-1.5">
                                                <CheckCircle2 className="w-3.5 h-3.5" /> 3. Exact Verify Token
                                            </div>
                                            <p className="text-gray-600">
                                                Paste this exact token into Meta&apos;s &ldquo;Verify token&rdquo; field:
                                                <span className="block font-mono text-[11px] font-semibold text-gray-800 mt-1 bg-gray-50 p-1 rounded border border-gray-200 select-all break-all">{connectedVerifyToken}</span>
                                            </p>
                                        </div>
                                    </div>

                                    {/* Action Buttons inside troubleshooter */}
                                    <div className="pt-2 flex flex-wrap gap-2 items-center justify-between border-t border-amber-200">
                                        <div className="flex flex-wrap gap-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={handleCopyWebhook}
                                                className="bg-white hover:bg-gray-50 text-xs border-gray-300"
                                            >
                                                {copied ? <Check className="w-3.5 h-3.5 text-green-600 mr-1.5" /> : <Copy className="w-3.5 h-3.5 mr-1.5" />}
                                                Copy Callback URL
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={handleCopyVerifyToken}
                                                className="bg-white hover:bg-gray-50 text-xs border-gray-300"
                                            >
                                                {copiedToken ? <Check className="w-3.5 h-3.5 text-green-600 mr-1.5" /> : <Copy className="w-3.5 h-3.5 mr-1.5" />}
                                                Copy Verify Token
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={handleCopyAll}
                                                className="bg-white hover:bg-gray-50 text-xs border-gray-300"
                                            >
                                                {copiedAll ? <Check className="w-3.5 h-3.5 text-green-600 mr-1.5" /> : <Copy className="w-3.5 h-3.5 mr-1.5" />}
                                                Copy Both
                                            </Button>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => setShowCustomTester(!showCustomTester)}
                                            className="text-xs text-blue-700 hover:text-blue-900 font-medium underline flex items-center gap-1"
                                        >
                                            <Terminal className="w-3 h-3" />
                                            {showCustomTester ? 'Hide URL Diagnostics' : 'Diagnose Any URL / Custom Port'}
                                        </button>
                                    </div>

                                    {/* Custom URL Tester */}
                                    {showCustomTester && (
                                        <div className="p-3 bg-white rounded-lg border border-gray-200 space-y-2 animate-in fade-in">
                                            <label className="text-xs font-medium text-gray-700">Test Any Webhook URL (e.g. check why your previous URL failed):</label>
                                            <div className="flex gap-2">
                                                <Input
                                                    placeholder="e.g. https://whatsapp-api-frontend-drab.vercel.app:8000/api/v1/webhook"
                                                    value={customTestUrl}
                                                    onChange={(e) => setCustomTestUrl(e.target.value)}
                                                    className="font-mono text-xs flex-1"
                                                />
                                                <Button
                                                    size="sm"
                                                    onClick={() => handleTestWebhook(customTestUrl)}
                                                    disabled={isTestingWebhook || !customTestUrl.trim()}
                                                    className="bg-gray-800 hover:bg-gray-900 text-white text-xs"
                                                >
                                                    {isTestingWebhook ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                                                    Diagnose
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                        </>
                    )}
                </CardContent>
            </Card>

            {/* Connect Form */}
            {!isConnected && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <Card className="shadow-xl shadow-gray-200/40 border-gray-200/60 overflow-hidden">
                        <div className="h-1.5 w-full bg-gradient-to-r from-green-500 to-emerald-400" />
                        <CardHeader>
                            <CardTitle className="text-xl flex items-center gap-2">
                                <ShieldCheck className="w-5 h-5 text-green-500" />
                                Connect WhatsApp
                            </CardTitle>
                            <CardDescription>
                                Enter your Meta Cloud API credentials to start messaging.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-700">Phone Number ID</label>
                                <Input
                                    placeholder="e.g. 114456789012345"
                                    value={phoneNumberId}
                                    onChange={(e) => setPhoneNumberId(e.target.value)}
                                    className="font-mono text-sm"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-700">WhatsApp Business Account ID</label>
                                <Input
                                    placeholder="e.g. 105678901234567"
                                    value={whatsappBusinessAccountId}
                                    onChange={(e) => setWhatsappBusinessAccountId(e.target.value)}
                                    className="font-mono text-sm"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-700">Access Token</label>
                                <Input
                                    type="password"
                                    placeholder="Your permanent access token"
                                    value={accessToken}
                                    onChange={(e) => setAccessToken(e.target.value)}
                                    className="font-mono text-sm"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-700">Display Phone Number <span className="text-gray-400 font-normal">(optional)</span></label>
                                <Input
                                    placeholder="e.g. +1 555 0123"
                                    value={whatsappNumber}
                                    onChange={(e) => setWhatsappNumber(e.target.value)}
                                    className="text-sm"
                                />
                            </div>

                            {verifyResult && (
                                <div className={`rounded-lg p-3 flex items-center gap-2 text-sm ${verifyResult.success ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                                    {verifyResult.success ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                                    {verifyResult.success ? `Verified! Phone: ${verifyResult.phoneNumber}` : verifyResult.error}
                                </div>
                            )}
                        </CardContent>
                        <CardFooter className="bg-gray-50/50 border-t flex justify-end gap-3">
                            <Button
                                variant="outline"
                                onClick={handleVerify}
                                disabled={!phoneNumberId.trim() || !whatsappBusinessAccountId.trim() || !accessToken.trim() || isVerifying}
                            >
                                {isVerifying ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                                Test Connection
                            </Button>
                            <Button
                                className="bg-green-600 hover:bg-green-700 text-white shadow-md shadow-green-600/20"
                                onClick={handleConnect}
                                disabled={!phoneNumberId.trim() || !whatsappBusinessAccountId.trim() || !accessToken.trim() || isConnecting}
                            >
                                {isConnecting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                                Connect & Save
                            </Button>
                        </CardFooter>
                    </Card>

                    {/* Setup Instructions */}
                    <Card className="shadow-xl shadow-gray-200/40 border-gray-200/60 overflow-hidden">
                        <div className="h-1.5 w-full bg-gradient-to-r from-blue-500 to-indigo-400" />
                        <CardHeader>
                            <CardTitle className="text-xl flex items-center gap-2">
                                <ExternalLink className="w-5 h-5 text-blue-500" />
                                Meta Developer Setup
                            </CardTitle>
                            <CardDescription>
                                Follow these steps to get your WhatsApp API credentials.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <ol className="space-y-4 text-sm text-gray-700">
                                <li className="flex gap-3">
                                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-xs font-bold flex items-center justify-center">1</span>
                                    <span>Go to <a href="https://developers.facebook.com" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline font-medium">developers.facebook.com</a> and create or select your app.</span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-xs font-bold flex items-center justify-center">2</span>
                                    <span>Add the <strong>WhatsApp</strong> product to your Meta app.</span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-xs font-bold flex items-center justify-center">3</span>
                                    <span>In <strong>WhatsApp → API Setup</strong>, copy the <strong>Phone Number ID</strong> and generate a <strong>permanent access token</strong>.</span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 text-blue-600 text-xs font-bold flex items-center justify-center">4</span>
                                    <span>In <strong>WhatsApp → Configuration</strong>, set the webhook URL below and subscribe to <strong>messages</strong>.</span>
                                </li>
                            </ol>

                            <div className="mt-4 space-y-2">
                                <label className="text-sm font-medium text-gray-700">Your Webhook URL</label>
                                <div className="flex items-center gap-2">
                                    <Input
                                        readOnly
                                        value={webhookUrl}
                                        className="font-mono text-xs bg-gray-50"
                                    />
                                    <Button variant="outline" size="icon" onClick={handleCopyWebhook}>
                                        {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                                    </Button>
                                </div>
                                <p className="text-[11px] text-amber-700 bg-amber-50 rounded px-2.5 py-1.5 border border-amber-200">
                                    ⚠️ <strong>Important:</strong> Do not add custom ports like <code className="text-red-600 font-mono font-semibold">:8000</code> in Meta. Meta requires standard HTTPS (port 443).
                                </p>
                            </div>

                            <div className="mt-2 space-y-2">
                                <label className="text-sm font-medium text-gray-700">Webhook Verify Token</label>
                                <p className="text-xs text-amber-600 bg-amber-50 rounded px-3 py-2 border border-amber-200">
                                    Your unique verify token will be generated when you connect. Use it in Meta&apos;s webhook verification field.
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
}
