const donationForm = document.getElementById('donationForm');

function resolveApiBase() {
  const configured = document
    .querySelector('meta[name="mpesa-api-base"]')
    ?.getAttribute('content')
    ?.trim();

  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // ignore invalid meta value and fall back to same-origin
    }
  }

  // Same-origin works natively on https://edreanochieng.netlify.app (via Netlify Functions),
  // localhost:3000 (via Express), and any custom deployment domain.
  return '';
}

async function readJsonSafe(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

if (donationForm) {
  const amountInput = document.getElementById('amount');
  const phoneInput = document.getElementById('phoneNumber');
  const submitButton = document.getElementById('submitDonation');
  const submitLabel = document.getElementById('submitLabel');
  const status = document.getElementById('donationStatus');
  const paymentBanner = document.getElementById('paymentBanner');
  const manualPayBox = document.getElementById('manualPayBox');
  const manualPayList = document.getElementById('manualPayList');
  const presetButtons = Array.from(document.querySelectorAll('[data-preset-amount]'));

  let activePollTimer = 0;
  let activePollRun = 0;

  function renderManualPay(manualPay) {
    if (!manualPay || !manualPayBox || !manualPayList) return;
    const rows = [];
    if (manualPay.till) rows.push(['Buy Goods Till', manualPay.till]);
    if (manualPay.paybill) rows.push(['PayBill Business No.', manualPay.paybill]);
    if (manualPay.account) rows.push(['Account', manualPay.account]);
    if (manualPay.phone) rows.push(['Send Money', manualPay.phone]);
    if (!rows.length) return;

    manualPayList.replaceChildren(
      ...rows.map(([label, value]) => {
        const li = document.createElement('li');
        li.append(document.createTextNode(`${label}: `));
        const strong = document.createElement('strong');
        strong.textContent = value;
        li.append(strong);
        return li;
      })
    );
    manualPayBox.hidden = false;
  }

  async function loadDonationConfig() {
    const apiBase = resolveApiBase();
    try {
      const res = await fetch(`${apiBase}/api/donations/config`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const cfg = await readJsonSafe(res);
      if (!cfg) return;

      if (cfg.manualPay) {
        renderManualPay(cfg.manualPay);
      }

      if (cfg.stkReady === false && paymentBanner) {
        paymentBanner.textContent = cfg.manualPay
          ? 'Automatic M-Pesa Express prompts are temporarily offline on this host. You can use the direct M-Pesa details below instead.'
          : 'M-Pesa Express is awaiting Safaricom Daraja credentials on this deployment. Once configured in the server environment, payment prompts will send immediately.';
        paymentBanner.hidden = false;
      }
    } catch {
      // ignore non-critical config probe failure
    }
  }

  loadDonationConfig();

  function stopPolling() {
    activePollRun += 1;
    if (activePollTimer) {
      window.clearTimeout(activePollTimer);
      activePollTimer = 0;
    }
  }

  function syncPresetSelection() {
    const current = Number(amountInput?.value);
    presetButtons.forEach((btn) => {
      const preset = Number(btn.dataset.presetAmount);
      btn.setAttribute('aria-pressed', String(current === preset));
    });
  }

  presetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!amountInput) return;
      amountInput.value = btn.dataset.presetAmount || '';
      syncPresetSelection();
      phoneInput?.focus();
    });
  });

  amountInput?.addEventListener('input', syncPresetSelection);

  function pollPaymentStatus(apiBase, checkoutRequestId, runId, attempt = 0) {
    const MAX_ATTEMPTS = 15;
    const INTERVAL_MS = 4000;

    if (runId !== activePollRun) return;
    if (attempt >= MAX_ATTEMPTS) {
      status.dataset.state = 'pending';
      status.textContent =
        'Prompt sent. If you completed the payment on your phone, check your M-Pesa SMS for confirmation.';
      return;
    }

    activePollTimer = window.setTimeout(async () => {
      if (runId !== activePollRun) return;
      try {
        const res = await fetch(
          `${apiBase}/api/donations/status/${encodeURIComponent(checkoutRequestId)}`,
          { method: 'GET', headers: { Accept: 'application/json' } }
        );
        const data = await readJsonSafe(res);
        if (runId !== activePollRun) return;

        if (!res.ok || !data) {
          pollPaymentStatus(apiBase, checkoutRequestId, runId, attempt + 1);
          return;
        }

        if (data.status === 'completed') {
          status.dataset.state = 'success';
          status.textContent = data.receiptNumber
            ? `Payment confirmed (Receipt ${data.receiptNumber}). Thank you for supporting Edrean’s work.`
            : data.message || 'Payment confirmed. Thank you for supporting Edrean’s work.';
          return;
        }

        if (data.status === 'cancelled' || data.status === 'timeout' || data.status === 'failed') {
          status.dataset.state = 'error';
          status.textContent = data.message || 'The M-Pesa payment was not completed.';
          return;
        }

        pollPaymentStatus(apiBase, checkoutRequestId, runId, attempt + 1);
      } catch {
        if (runId === activePollRun) {
          pollPaymentStatus(apiBase, checkoutRequestId, runId, attempt + 1);
        }
      }
    }, INTERVAL_MS);
  }

  donationForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    stopPolling();

    status.textContent = '';
    status.dataset.state = '';

    if (!donationForm.reportValidity()) return;

    const amount = Number(amountInput.value);
    const phoneNumber = phoneInput.value.trim();

    if (!Number.isInteger(amount) || amount < 1 || amount > 250000) {
      status.dataset.state = 'error';
      status.textContent = 'Enter a whole amount between KSh 1 and KSh 250,000.';
      amountInput.focus();
      return;
    }

    submitButton.disabled = true;
    submitLabel.textContent = 'Sending prompt…';
    status.dataset.state = 'pending';
    status.textContent = 'Connecting to Safaricom M-Pesa…';

    const apiBase = resolveApiBase();
    const runId = activePollRun;

    try {
      const response = await fetch(`${apiBase}/api/donations/stk-push`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ amount, phoneNumber }),
      });

      const result = await readJsonSafe(response);

      if (!response.ok) {
        throw new Error(
          result?.message || 'The payment prompt could not be sent right now. Please try again.'
        );
      }

      status.dataset.state = 'success';
      status.textContent =
        'Prompt sent! Enter your M-Pesa PIN on your phone — waiting for confirmation…';

      if (result?.checkoutRequestId) {
        pollPaymentStatus(apiBase, result.checkoutRequestId, runId, 0);
      }
    } catch (error) {
      status.dataset.state = 'error';
      status.textContent =
        error?.message || 'Unable to reach the payment service. Please try again.';
    } finally {
      submitButton.disabled = false;
      submitLabel.textContent = 'Send payment prompt';
    }
  });
}
