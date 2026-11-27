const donationForm = document.getElementById('donationForm');

if (donationForm) {
  const submitButton = document.getElementById('submitDonation');
  const submitLabel = document.getElementById('submitLabel');
  const status = document.getElementById('donationStatus');

  donationForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    status.textContent = '';
    status.dataset.state = '';

    if (!donationForm.reportValidity()) return;

    submitButton.disabled = true;
    submitLabel.textContent = 'Sending prompt…';
    status.textContent = 'Connecting to M-Pesa…';

    const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    const apiBase = isLocal
      ? `${window.location.protocol}//${window.location.host}`
      : 'https://edrean-backend.vercel.app';

    try {
      const response = await fetch(`${apiBase}/api/donations/stk-push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(document.getElementById('amount').value),
          phoneNumber: document.getElementById('phoneNumber').value,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'The payment prompt could not be sent.');
      }

      status.dataset.state = 'success';
      status.textContent = 'Prompt sent. Check your phone and complete the payment in M-Pesa.';
    } catch (error) {
      status.dataset.state = 'error';
      status.textContent = error.message || 'Unable to reach the payment service. Please try again.';
    } finally {
      submitButton.disabled = false;
      submitLabel.textContent = 'Send payment prompt';
    }
  });
}
