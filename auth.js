function bindAuthForm(form, endpoint) {
  const msg = form.querySelector('.msg');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const btn = form.querySelector('button.primary');
    const body = Object.fromEntries(new FormData(form));

    msg.textContent = '';

    if ('confirmPassword' in body && body.confirmPassword !== body.password) {
      msg.textContent = 'Passwords do not match.';
      return;
    }

    btn.disabled = true;

    try {
      const result = await api(endpoint, { method: 'POST', body });

      // Signup now requires email verification, so do not redirect.
      if (result.message && !result.user) {
        msg.textContent = result.message;
        btn.disabled = false;
        return;
      }

      // Normal login behavior remains unchanged.
      location.href = homeFor(result.user);

    } catch (err) {
      msg.textContent = err.message;
      btn.disabled = false;
    }
  });
}
