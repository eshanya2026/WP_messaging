import { ENV } from '../config/env.js';
import { toWatiDigits } from '../utils/phoneUtils.js';

export interface WatiMessagePayload {
  whatsappNumber: string;
  templateName: string;
  broadcastTitle: string;
  parameters: Array<{ name: string; value: string }>;
}

export class WatiService {
  private static endpoint = ENV.WATI_API_ENDPOINT;
  private static token = ENV.WATI_ACCESS_TOKEN;

  /**
   * Fetch approved WhatsApp templates from live WATI API
   * STRICT FILTER: Only returns APH Connect templates (prefixed with 'aph_').
   * Completely excludes other hospital applications' templates (PACS, MHC, Incident, Lab, etc.)
   */
  public static async fetchTemplates(): Promise<any[]> {
    try {
      const url = `${this.endpoint}/api/v1/getMessageTemplates`;
      console.log(`[WATI Service] Synchronizing APH Connect templates from ${url}`);
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`WATI API returned HTTP ${response.status}: ${response.statusText}`);
      }

      const json = (await response.json()) as any;
      if (json.result === 'success' && Array.isArray(json.messageTemplates)) {
        // Filter strictly for APH Connect templates (prefix 'aph_')
        // Exclude PACS, Incident, MHC, Lab, Discharge, etc.
        const aphOnly = json.messageTemplates.filter((t: any) => {
          const name = String(t.elementName || '').toLowerCase();
          const isOtherApp =
            name.includes('pacs') ||
            name.includes('incident') ||
            name.includes('healthcheck') ||
            name.includes('mhc') ||
            name.includes('discharge') ||
            name.includes('lab') ||
            name.includes('investigation') ||
            name.includes('onboarding');
          if (isOtherApp) return false;
          if (t.status === 'DELETED' || t.statusString === 'DELETED') return false;
          return name.startsWith('aph_') || name.startsWith('aphconnect_');
        });

        console.log(`[WATI Service] Found ${aphOnly.length} APH Connect templates (filtered out ${json.messageTemplates.length - aphOnly.length} templates from other hospital systems).`);

        return aphOnly.map((t: any) => ({
          id: t.id || `tmpl-${t.elementName}`,
          watiTemplateId: t.elementName,
          name: t.elementName,
          category: t.category || 'UTILITY',
          language: t.language?.value || 'en',
          headerType: t.header?.headerTypeString?.toUpperCase() || (t.header?.text ? 'TEXT' : 'NONE'),
          headerContent: t.header?.text || t.header?.link || undefined,
          body: t.body || '',
          footer: t.footer || '',
          buttons: Array.isArray(t.buttons)
            ? t.buttons.map((b: any) => ({
                type: b.type === 'quick_reply' ? 'QUICK_REPLY' : (b.type?.toUpperCase() || 'QUICK_REPLY'),
                text: b.parameter?.text || b.text || 'Button',
                value: b.parameter?.url || b.parameter?.phoneNumber || undefined,
              }))
            : [],
          variables: Array.isArray(t.customParams)
            ? t.customParams.map((p: any) => ({
                key: p.paramName,
                sampleValue: p.paramValue,
                description: `Variable {{${p.paramName}}}`,
              }))
            : [],
          status: t.status || (t.statusString === 'APPROVED' ? 'APPROVED' : 'PENDING'),
          lastSynced: new Date().toISOString(),
          createdAt: t.lastModified?.split('T')[0] || new Date().toISOString().split('T')[0],
        }));
      }
      return [];
    } catch (err: any) {
      console.error(`[WATI Service] Error syncing templates: ${err.message}`);
      return [];
    }
  }

  /**
   * Submit a new template to WATI & Meta for approval
   * Appears in WATI application under Templates for verification.
   * Does NOT disturb or touch any existing templates.
   */
  public static async createTemplateInWati(payload: {
    elementName: string;
    category: string;
    language?: string;
    header?: { type: string; text?: string; link?: string };
    body: string;
    footer?: string;
    buttons?: any[];
    customParams?: Array<{ paramName: string; paramValue: string }>;
  }): Promise<{ success: boolean; data?: any; error?: string }> {
    try {
      const url = `${this.endpoint}/api/v1/whatsApp/templates`;
      console.log(`[WATI Service] Submitting template "${payload.elementName}" to WATI API (${url})`);

      const watiPayload: any = {
        type: 'template',
        elementName: payload.elementName,
        language: payload.language || 'en',
        category: payload.category || 'UTILITY',
        body: payload.body,
      };

      if (payload.header && payload.header.type !== 'NONE') {
        watiPayload.header = {
          type: payload.header.type,
          text: payload.header.text,
          link: payload.header.link,
        };
      }

      if (payload.footer) {
        watiPayload.footer = payload.footer;
      }

      if (payload.buttons && payload.buttons.length > 0) {
        watiPayload.buttons = payload.buttons;
      }

      if (payload.customParams && payload.customParams.length > 0) {
        watiPayload.customParams = payload.customParams;
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(watiPayload),
      });

      const resData = (await response.json()) as any;
      console.log(`[WATI Service] Template submission response:`, resData);

      if (resData.ok || resData.result) {
        return {
          success: true,
          data: resData.result || resData,
        };
      } else {
        const errorDetail =
          resData.error?.error_user_msg ||
          resData.error?.message ||
          resData.message ||
          resData.info ||
          'Failed to submit template to WATI';
        return {
          success: false,
          error: errorDetail,
        };
      }
    } catch (err: any) {
      console.error(`[WATI Service] Error creating template in WATI: ${err.message}`);
      return {
        success: false,
        error: err.message,
      };
    }
  }

  /**
   * Delete a template from WATI and Meta
   * Endpoint: DELETE /{tenantId}/api/v1/whatsApp/templates/{wabaId}/{templateName}
   */
  public static async deleteTemplateInWati(params: {
    templateName: string;
    wabaId?: string;
    language?: string;
  }): Promise<{ success: boolean; message: string }> {
    try {
      const cleanName = params.templateName.trim();
      const lang = params.language || 'en';
      const wabaId = params.wabaId || '1535495804649376';

      console.log(`[WATI Service] Deleting template "${cleanName}" (${lang}) from WATI...`);

      // 1. Try language-specific delete endpoint: DELETE /api/v1/whatsApp/templates/{wabaId}/{name}/{lang}
      const urlWithLang = `${this.endpoint}/api/v1/whatsApp/templates/${wabaId}/${cleanName}/${lang}`;
      let response = await fetch(urlWithLang, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
      });

      let resData = (await response.json().catch(() => ({}))) as any;
      console.log(`[WATI Service] Delete template response (with lang):`, resData);

      // 2. If not successful or not found, try without language: DELETE /api/v1/whatsApp/templates/{wabaId}/{name}
      if (!resData.ok && !resData.result?.toLowerCase?.().includes('success')) {
        const urlByName = `${this.endpoint}/api/v1/whatsApp/templates/${wabaId}/${cleanName}`;
        console.log(`[WATI Service] Retrying deletion across all languages via ${urlByName}`);
        const retryRes = await fetch(urlByName, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        });
        const retryData = (await retryRes.json().catch(() => ({}))) as any;
        console.log(`[WATI Service] Delete template response (by name):`, retryData);

        if (retryData.ok || (typeof retryData.result === 'string' && retryData.result.toLowerCase().includes('success'))) {
          return { success: true, message: `Template "${cleanName}" successfully deleted from WATI.` };
        }

        // If template was already deleted or not found in WATI, report success so local removal proceeds cleanly
        if (
          (typeof retryData.result === 'string' && retryData.result.includes('not found')) ||
          (typeof resData.result === 'string' && resData.result.includes('not found'))
        ) {
          return { success: true, message: `Template "${cleanName}" removed locally (already absent or deleted in WATI).` };
        }

        return {
          success: retryData.ok || false,
          message: retryData.result || retryData.message || resData.result || 'Failed to delete template from WATI',
        };
      }

      return {
        success: true,
        message: `Template "${cleanName}" successfully deleted from WATI.`,
      };
    } catch (err: any) {
      console.error(`[WATI Service] Error deleting template from WATI: ${err.message}`);
      return {
        success: false,
        message: err.message,
      };
    }
  }

  /**
   * Strictly sanitize parameter values to satisfy WhatsApp Meta Cloud API constraints:
   * Meta rejects parameters containing \r, \n, \t or 4+ consecutive spaces.
   */
  public static sanitizeParam(val: any): string {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  /**
   * Dispatch a template message to an employee WhatsApp number
   */
  public static async sendTemplateMessage(payload: WatiMessagePayload): Promise<{
    success: boolean;
    providerMessageId?: string;
    status: string;
    error?: string;
  }> {
    try {
      const cleanNumber = toWatiDigits(payload.whatsappNumber);
      const url = `${this.endpoint}/api/v1/sendTemplateMessage?whatsappNumber=${cleanNumber}`;

      // Clean all parameter values for Meta compatibility
      const cleanParams = (payload.parameters || []).map((p) => ({
        ...p,
        value: this.sanitizeParam(p.value),
      }));

      console.log(
        `[WATI Service] Dispatching template "${payload.templateName}" to ${cleanNumber} with sanitized params:`,
        cleanParams
      );

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          template_name: payload.templateName,
          broadcast_name: payload.broadcastTitle || 'APH Connect Broadcast',
          parameters: cleanParams,
        }),
      });

      const resData = (await response.json()) as any;
      console.log('[WATI Service] Send response:', resData);

      const isSuccess =
        response.ok &&
        (resData.result === 'success' || resData.result === true) &&
        resData.validWhatsAppNumber !== false;

      if (isSuccess) {
        return {
          success: true,
          providerMessageId: resData.id || resData.phone_id || resData.local_message_id || `wati_${Date.now()}`,
          status: 'submitted',
        };
      } else {
        let errorMessage = resData.info || resData.message;
        if (!errorMessage && resData.validWhatsAppNumber === false) {
          errorMessage = `Recipient phone number (+${payload.whatsappNumber}) is not registered on WhatsApp.`;
        }
        return {
          success: false,
          status: 'failed',
          error: errorMessage || JSON.stringify(resData),
        };
      }
    } catch (err: any) {
      console.error(`[WATI Service] Error dispatching message: ${err.message}`);
      return {
        success: false,
        status: 'failed',
        error: err.message,
      };
    }
  }

  /**
   * Dispatch bulk broadcast template messages to multiple employees simultaneously via WATI
   */
  public static async sendBatchTemplateMessages(payload: {
    templateName: string;
    broadcastTitle: string;
    receivers: Array<{
      whatsappNumber: string;
      customParams: Array<{ name: string; value: string }>;
    }>;
  }): Promise<{ success: boolean; dispatchedCount: number; error?: string }> {
    try {
      const url = `${this.endpoint}/api/v1/sendTemplateMessages`;
      console.log(
        `[WATI Service] Launching bulk broadcast "${payload.broadcastTitle}" using template "${payload.templateName}" to ${payload.receivers.length} receivers.`
      );

      const formattedReceivers = payload.receivers.map((r) => ({
        whatsappNumber: toWatiDigits(r.whatsappNumber),
        customParams: (r.customParams || []).map((cp) => ({
          name: cp.name,
          value: this.sanitizeParam(cp.value),
        })),
      }));

      // Chunk in batches of 500 for maximum reliability
      const BATCH_SIZE = 500;
      let totalDispatched = 0;

      for (let i = 0; i < formattedReceivers.length; i += BATCH_SIZE) {
        const batch = formattedReceivers.slice(i, i + BATCH_SIZE);
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            template_name: payload.templateName,
            broadcast_name: payload.broadcastTitle || 'APH Connect Hospital Broadcast',
            Receivers: batch,
          }),
        });

        const resData = (await response.json()) as any;
        console.log(`[WATI Service] Batch ${Math.floor(i / BATCH_SIZE) + 1} response:`, resData);

        if (response.ok && resData.result) {
          totalDispatched += batch.length;
        } else {
          console.warn(`[WATI Service] Batch error:`, resData);
        }
      }

      return {
        success: totalDispatched > 0,
        dispatchedCount: totalDispatched,
        error: totalDispatched === 0 ? 'WATI bulk dispatch rejected' : undefined,
      };
    } catch (err: any) {
      console.error(`[WATI Service] Bulk dispatch exception:`, err.message);
      return { success: false, dispatchedCount: 0, error: err.message };
    }
  }

  /**
   * Process incoming Webhook callback payload from WATI
   */
  public static processWebhookEvent(body: any): {
    eventType: 'delivery_status' | 'opt_out' | 'unknown';
    data: any;
  } {
    // Check if event is an inbound STOP keyword message
    if (body.text) {
      const text = String(body.text).trim().toUpperCase();
      if (text === 'STOP' || text === 'UNSUBSCRIBE' || text === 'CANCEL') {
        return {
          eventType: 'opt_out',
          data: {
            whatsappNumber: body.waId || body.senderPhone,
            keyword: text,
            receivedAt: new Date(),
          },
        };
      }
    }

    // Check delivery receipts
    if (body.statusString || body.eventType === 'message_status') {
      return {
        eventType: 'delivery_status',
        data: {
          providerMessageId: body.id || body.messageId,
          status: body.statusString || body.status,
          timestamp: new Date(),
        },
      };
    }

    return { eventType: 'unknown', data: body };
  }

  /**
   * Fetch live message delivery records directly from WATI API for a specific phone number
   */
  public static async fetchLiveMessagesForNumber(whatsappNumber: string): Promise<any[]> {
    try {
      const cleanNum = toWatiDigits(whatsappNumber);
      const url = `${this.endpoint}/api/v1/getMessages/${cleanNum}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
      });

      if (!response.ok) return [];
      const json = (await response.json()) as any;
      if (json && json.result === 'success' && json.messages && Array.isArray(json.messages.items)) {
        return json.messages.items;
      }
      return [];
    } catch (err: any) {
      console.warn(`[WATI Service] Could not fetch live messages for ${whatsappNumber}:`, err.message);
      return [];
    }
  }

  /**
   * Fetch live delivery reports across multiple tracked phone numbers
   */
  public static async fetchLiveDeliveryReports(phoneNumbers: string[]): Promise<any[]> {
    const allRecords: any[] = [];
    for (const num of phoneNumbers) {
      const items = await this.fetchLiveMessagesForNumber(num);
      allRecords.push(...items.map((i) => ({ ...i, targetNumber: num })));
    }
    return allRecords;
  }

  /**
   * Resolve base origin for WATI v3 API endpoints (/api/ext/v3/...)
   */
  private static getBaseOrigin(): string {
    try {
      return new URL(this.endpoint).origin;
    } catch {
      return 'https://live-mt-server.wati.io';
    }
  }

  /**
   * Map Meta WhatsApp Cloud API failure codes to clear hospital-readable descriptions
   */
  public static mapMetaErrorCode(failedCode?: string): {
    errorCode: string;
    errorDescription: string;
  } {
    const code = String(failedCode || '').trim();
    const knownErrors: Record<string, string> = {
      '131049': 'Blocked by Meta (Marketing Cap): Has WhatsApp, but Meta suppressed this Marketing template due to frequency/engagement limits (Code 131049).',
      '131026': 'Not on WhatsApp / Undeliverable: Phone number is not registered on WhatsApp, blocked business, or handset unreachable (Code 131026).',
      '130472': 'Meta Experiment Holdout (Marketing): Has WhatsApp, but Meta withheld this Marketing template as part of an A/B holdout test (Code 130472).',
      '131047': 'Re-engagement Required (131047): Over 24 hours passed since last customer reply.',
      '131051': 'Unsupported Message Type (131051): Recipient device or WhatsApp client does not support template format.',
    };
    return {
      errorCode: code ? `META_${code}` : 'ERR_DELIVERY_FAILED',
      errorDescription: knownErrors[code] || (code ? `WhatsApp delivery rejected with Meta code ${code}.` : 'Message undeliverable by WhatsApp/Meta gateway.'),
    };
  }

  /**
   * Fetch single broadcast metadata + live statistics from WATI v3 API (READ-ONLY GET)
   */
  public static async fetchBroadcastDetailsV3(broadcastId: string): Promise<any | null> {
    try {
      const url = `${this.getBaseOrigin()}/api/ext/v3/broadcasts/${encodeURIComponent(broadcastId)}`;
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
      });
      if (!response.ok) return null;
      return await response.json();
    } catch (err: any) {
      console.warn(`[WATI v3] Could not fetch broadcast ${broadcastId}:`, err.message);
      return null;
    }
  }

  /**
   * Find matching WATI v3 broadcast IDs for a campaign by templateId and created date (READ-ONLY GET)
   */
  public static async findBroadcastsForCampaignV3(params: {
    broadcastIds?: string[];
    templateId?: string;
    createdAt?: string;
  }): Promise<string[]> {
    if (Array.isArray(params.broadcastIds) && params.broadcastIds.length > 0) {
      return params.broadcastIds;
    }
    if (!params.templateId || !params.createdAt) return [];

    try {
      const datePart = params.createdAt.slice(0, 10); // YYYY-MM-DD
      const origin = this.getBaseOrigin();
      const matchedIds: string[] = [];

      // Query broadcasts created on that date (UTC +/- 1 day buffer for IST offsets)
      const baseDate = new Date(`${datePart}T00:00:00Z`);
      const prevDay = new Date(baseDate.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const nextDay = new Date(baseDate.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

      for (let page = 1; page <= 12; page++) {
        const url = `${origin}/api/ext/v3/broadcasts?date_from=${prevDay}T00:00:00Z&date_to=${nextDay}T23:59:59Z&page_size=100&page_number=${page}`;
        const res = await fetch(url, {
          method: 'GET',
          headers: { Authorization: `Bearer ${this.token}` },
        });
        if (!res.ok) break;
        const json = (await res.json()) as any;
        const list = Array.isArray(json.broadcasts) ? json.broadcasts : [];
        for (const b of list) {
          if (b.template_id === params.templateId && b.id) {
            matchedIds.push(b.id);
          }
        }
        if (list.length < 100) break;
      }
      return matchedIds;
    } catch (err: any) {
      console.warn(`[WATI v3] Broadcast discovery failed:`, err.message);
      return [];
    }
  }

  /**
   * Fetch complete live recipient statuses and aggregate statistics across WATI v3 broadcast batches (READ-ONLY GET)
   */
  public static async fetchBroadcastRecipientsV3(broadcastIds: string[]): Promise<{
    statistics: {
      totalRecipients: number;
      sent: number;
      delivered: number;
      read: number;
      replied: number;
      failed: number;
    };
    recipients: any[];
  }> {
    const statistics = {
      totalRecipients: 0,
      sent: 0,
      delivered: 0,
      read: 0,
      replied: 0,
      failed: 0,
    };
    const recipients: any[] = [];
    const origin = this.getBaseOrigin();

    for (const id of broadcastIds) {
      const details = await this.fetchBroadcastDetailsV3(id);
      const stats = details?.statistics || {};
      statistics.totalRecipients += stats.total_recipients || 0;
      statistics.sent += stats.total_sent || 0;
      statistics.delivered += stats.total_delivered || 0;
      statistics.read += stats.total_read || 0;
      statistics.replied += stats.total_replied || 0;
      statistics.failed += stats.total_failed || 0;

      const totalExpected = stats.total_recipients || 500;
      const totalPages = Math.max(1, Math.ceil(totalExpected / 100));

      // Fetch pages concurrently in small chunks of 5 to avoid rate limiting
      for (let start = 1; start <= totalPages; start += 5) {
        const batchPages: number[] = [];
        for (let p = start; p < start + 5 && p <= totalPages; p++) {
          batchPages.push(p);
        }
        const results = await Promise.all(
          batchPages.map(async (p) => {
            try {
              const url = `${origin}/api/ext/v3/broadcasts/${encodeURIComponent(id)}/recipients?page_size=100&page_number=${p}`;
              const r = await fetch(url, {
                method: 'GET',
                headers: { Authorization: `Bearer ${this.token}` },
              });
              if (!r.ok) return [];
              const json = (await r.json()) as any;
              return Array.isArray(json.recipients)
                ? json.recipients.map((rec: any) => ({ ...rec, broadcastId: id }))
                : [];
            } catch {
              return [];
            }
          })
        );
        for (const pageItems of results) {
          recipients.push(...pageItems);
        }
      }
    }

    return { statistics, recipients };
  }
}
