/**
 * Error khusus untuk komunikasi ke layanan AI internal (FastAPI).
 */
export class AiServiceError extends Error {
    constructor(code, message, statusCode = 503) {
        super(message);
        this.name = 'AiServiceError';
        this.code = code;
        this.statusCode = statusCode;
    }
}

/**
 * Alamat dan API key layanan AI per jenis layanan.
 * Ringkasan (Gemini) boleh berada di host lain dari prediksi (LSTM), jadi punya env sendiri.
 *
 * @param {'forecast'|'summary'} layanan
 * @returns {{ baseUrl: string|undefined, apiKey: string|undefined }}
 */
export const ambilKonfigurasiAi = (layanan = 'forecast') => {
    const forecastUrl = process.env.AI_SERVICE_URL?.trim() || undefined;
    const forecastKey = process.env.AI_SERVICE_KEY?.trim() || undefined;
    if (layanan === 'summary') {
        const summaryUrl = process.env.AI_SUMMARY_URL?.trim();
        if (summaryUrl) {
            return { baseUrl: summaryUrl, apiKey: process.env.AI_SUMMARY_KEY?.trim() || undefined };
        }
    }
    return { baseUrl: forecastUrl, apiKey: forecastKey };
};

/**
 * Mengirim request POST JSON ke layanan AI internal dengan header X-API-Key dan timeout.
 *
 * @param {string} path - Path endpoint AI service (mis. '/forecast' atau '/summary').
 * @param {object} body - Payload snake_case sesuai kontrak ai-service.openapi.yaml.
 * @param {number} timeoutMs - Batas waktu tunggu dalam milidetik.
 * @param {'forecast'|'summary'} [layanan='forecast'] - Layanan tujuan. Prediksi memakai
 *   AI_SERVICE_URL (ML service LSTM). Ringkasan memakai AI_SUMMARY_URL (layanan Gemini) bila diisi,
 *   selain itu ikut AI_SERVICE_URL.
 * @returns {Promise<object>} Respons JSON dari layanan AI.
 */
export const panggilAiService = async (path, body, timeoutMs, layanan = 'forecast') => {
    const { baseUrl, apiKey } = ambilKonfigurasiAi(layanan);
    if (!baseUrl) {
        throw new AiServiceError(
            'AI_SERVICE_UNAVAILABLE',
            'Layanan prediksi sedang tidak tersedia. Coba lagi beberapa saat.',
            503
        );
    }

    const url = `${baseUrl.replace(/\/+$/, '')}${path}`;
    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) {
        headers['X-API-Key'] = apiKey;
    }

    let response;
    try {
        response = await fetch(url, {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(timeoutMs),
        });
    } catch (err) {
        if (err.name === 'TimeoutError' || err.name === 'AbortError') {
            throw new AiServiceError(
                'AI_SERVICE_TIMEOUT',
                'Layanan AI melebihi batas waktu tunggu.',
                504
            );
        }
        throw new AiServiceError(
            'AI_SERVICE_UNAVAILABLE',
            'Layanan prediksi sedang tidak tersedia. Coba lagi beberapa saat.',
            503
        );
    }

    let data = null;
    try {
        data = await response.json();
    } catch {
        data = null;
    }

    if (!response.ok) {
        const remoteCode = data?.error?.code;
        const remoteMsg = data?.error?.message;
        if (response.status >= 500 || response.status === 401 || !remoteCode) {
            throw new AiServiceError(
                'AI_SERVICE_UNAVAILABLE',
                remoteMsg || 'Layanan prediksi sedang tidak tersedia. Coba lagi beberapa saat.',
                503
            );
        }
        throw new AiServiceError(
            remoteCode,
            remoteMsg || 'Permintaan ke layanan AI tidak valid.',
            response.status
        );
    }

    return data;
};
