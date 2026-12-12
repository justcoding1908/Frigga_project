import type { Checkout, PaymentProof } from '../api/types';

const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';
const MAX_TIMEOUT_SECONDS = 8 * 60;

/** Closes the window a minute before the seat hold ends, so nobody pays for a released seat. */
export const windowTimeout = (holdSeconds: number) => Math.min(MAX_TIMEOUT_SECONDS, Math.max(30, holdSeconds - 60));

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  description: string;
  prefill: { name?: string; email?: string };
  timeout: number;
  handler: (proof: PaymentProof) => void;
  modal: { ondismiss: () => void };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

let loading: Promise<void> | null = null;

/** Razorpay's payment window script, loaded the first time someone pays. */
function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      loading = null;
      reject(new Error('Could not load the payment window. Check your connection and try again.'));
    };
    document.body.appendChild(script);
  });
  return loading;
}

/** Resolves with Razorpay's proof of payment, or null if the window was closed. */
export async function openCheckout(
  checkout: Checkout,
  details: { description: string; name?: string; email?: string },
): Promise<PaymentProof | null> {
  await loadScript();
  return new Promise((resolve) => {
    new window.Razorpay!({
      key: checkout.keyId,
      amount: checkout.amount,
      currency: checkout.currency,
      order_id: checkout.orderId,
      name: 'NearBuzz',
      description: details.description,
      prefill: { name: details.name, email: details.email },
      timeout: windowTimeout(checkout.expiresInSeconds),
      handler: ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) =>
        resolve({ razorpay_order_id, razorpay_payment_id, razorpay_signature }),
      modal: { ondismiss: () => resolve(null) },
    }).open();
  });
}
