import type { Checkout, PaymentProof } from '../api/types';
import { formatPrice } from './money';
import { windowTimeout } from './razorpay';

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/**
 * The pretend payment window. Like Razorpay's, it resolves with proof of payment, or null if
 * closed, and a failed payment leaves it open to try again.
 */
export function openSimulatedCheckout(
  checkout: Checkout,
  details: { description: string },
  pay: () => Promise<PaymentProof>,
): Promise<PaymentProof | null> {
  return new Promise((resolve, reject) => {
    const overlay = element('div', 'sim-overlay');
    const dialog = element('div', 'card sim-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', 'Test payment');

    const note = element('p', 'field-error');
    note.setAttribute('role', 'alert');
    const payButton = element('button', 'btn btn-primary', `Pay ${formatPrice(checkout.amount / 100)}`);
    const failButton = element('button', 'btn btn-danger', 'Fail payment');
    const closeButton = element('button', 'btn btn-secondary', 'Close');
    const buttons = [payButton, failButton, closeButton];
    buttons.forEach((b) => (b.type = 'button'));

    dialog.append(
      element('h2', '', 'Test payment'),
      element('p', 'muted', 'This is a simulation. No real money moves.'),
      element('p', '', details.description),
      note,
      ...buttons,
    );
    overlay.append(dialog);

    // Keeps the page behind from being clicked or tabbed to.
    const page = document.getElementById('root');

    let done = false;
    const close = () => {
      if (done) return false;
      done = true;
      clearTimeout(timer);
      window.removeEventListener('popstate', leave);
      window.removeEventListener('keydown', onKey);
      page?.removeAttribute('inert');
      overlay.remove();
      return true;
    };
    const dismiss = () => {
      if (close()) resolve(null);
    };
    // Back and Escape close the window, but not once a payment is on its way.
    const leave = () => {
      if (!payButton.disabled) dismiss();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave();
    };

    payButton.onclick = () => {
      // Once paying has started, the window stays until the server answers.
      buttons.forEach((b) => (b.disabled = true));
      clearTimeout(timer);
      pay().then(
        (proof) => {
          if (close()) resolve(proof);
        },
        (err) => {
          if (close()) reject(err);
        },
      );
    };
    failButton.onclick = () => {
      note.textContent = 'Payment failed (simulated). Try again or close.';
    };
    closeButton.onclick = dismiss;

    const timer = setTimeout(dismiss, windowTimeout(checkout.expiresInSeconds) * 1000);
    window.addEventListener('popstate', leave);
    window.addEventListener('keydown', onKey);
    page?.setAttribute('inert', '');
    document.body.append(overlay);
    payButton.focus();
  });
}
