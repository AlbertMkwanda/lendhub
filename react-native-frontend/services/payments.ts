import { Linking } from 'react-native';

/**
 * NOTE:
 * - Replace PAYCHANGU_SECRET with real value (use react-native-config or secure storage).
 * - This implementation follows the Standard Checkout pattern: amount, currency, success_url, cancel_url, merchant_reference, metadata.
 */
const secretKey=process.env.PAYCHANGU_SECRET || 'sec-test-Ef1oie7LaFeHSW0lMLR1jU3OlN0TEcmX';
type ConsolidationPayload = {
    loanIds: number[];
    totalAmount: number; // major units (e.g. 1234.56)
    merchantReference?: string;
    customer?: {
        name?: string;
        email?: string;
        phone?: string;
    };
};

type PayChanguResponse = {
    checkout_url?: string;
    reference?: string;
    status?: string;
    [key: string]: any;
};

//const secretKey="sec-test-Ef1oie7LaFeHSW0lMLR1jU3OlN0TEcmX";
// URLs PayChangu will redirect to after payment. Use your app deep link / web endpoints.
const SUCCESS_URL = 'http://10.210.235.32:8000/api/payment/success';
const CANCEL_URL = 'http://10.210.235.32:8000/api/payment/cancel';

/**
 * Create a PayChangu standard checkout session for consolidated payment.
 * Returns the provider response (expecting checkout_url).
 */
export async function makeConsolidatedPayment(payload: ConsolidationPayload): Promise<PayChanguResponse> {
    console.log('Using PayChangu secret:', secretKey);
    if (!secretKey) {
        throw new Error('PayChangu secret not configured.');
    }

    // Convert to smallest currency unit if API expects integer (e.g. cents)
    const amountInteger = Math.round((payload.totalAmount || 0) * 100);

    const body: Record<string, any> = {
        amount: amountInteger,
        currency: 'MWK',
        success_url: SUCCESS_URL,
        cancel_url: CANCEL_URL,
        merchant_reference: payload.merchantReference || `consol_${Date.now()}`,
        metadata: {
            loan_ids: payload.loanIds,
        },
    };

    if (payload.customer) {
        body.customer = payload.customer;
    }

    const res = await fetch('https://api.paychangu.com/v1/checkout', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${secretKey}`,
        },
        body: JSON.stringify(body),
    });

    const text = await res.text();
    let data: any;
    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        throw new Error(`PayChangu returned non-JSON response: ${text}`);
    }

    if (!res.ok) {
        const errMsg = data?.message || JSON.stringify(data) || res.statusText;
        throw new Error(`PayChangu error: ${res.status} ${errMsg}`);
    }

    return data as PayChanguResponse;
}

/**
 * Open checkout URL in device (browser / deep link).
 */
export async function openCheckoutUrl(url?: string): Promise<boolean> {
    if (!url) return false;
    try {
        const supported = await Linking.canOpenURL(url);
        if (!supported) return false;
        await Linking.openURL(url);
        return true;
    } catch {
        return false;
    }
}