
(() => {
  const anchor =
    document.querySelector('nav a[href="#contact"]') ||
    document.querySelector('a[href="#contact"]');

  if (!anchor) return;

  const slot = anchor.parentElement.tagName === 'LI'
    ? anchor.parentElement
    : anchor;

  const container = slot.parentElement;

  // Add account button styling
  const style = document.createElement('style');
  style.textContent = `
    .nav-pill {
      border: 1px solid var(--accent, #3ddc84);
      border-radius: 999px;
      padding: .35rem .9rem;
      color: var(--accent, #3ddc84) !important;
    }
    .nav-pill:hover {
      background: var(--accent, #3ddc84);
      color: #06130b !important;
    }
  `;
  document.head.appendChild(style);

  // Create navigation links
  const make = (href, text, pill = false) => {
    const link = anchor.cloneNode(false);

    link.classList.remove('active', 'is-active', 'current');
    link.removeAttribute('aria-current');
    link.href = href;
    link.textContent = text;

    if (pill) link.classList.add('nav-pill');

    if (slot === anchor) return [link, link];

    const li = slot.cloneNode(false);
    li.appendChild(link);

    return [li, link];
  };

  // Show login/signup immediately
  const login = make('/login.html', 'Log in');
  const signup = make('/signup.html', 'Sign up', true);

  const accountNodes = [login[0], signup[0]];
  slot.after(...accountNodes);

  // Check the login session in the background
  const loadAccount = async () => {
    try {
      const response = await fetch('/api/auth/me', {
        credentials: 'same-origin',
        cache: 'no-store'
      });

      if (!response.ok) return;

      const data = await response.json();
      const user = data?.user;

      if (!user) return;

      const dashboard = make(
        user.role === 'admin' ? '/admin.html' : '/dashboard.html',
        user.role === 'admin' ? 'Admin' : 'Dashboard',
        true
      );

      const logout = make('#', 'Log out');

      logout[1].addEventListener('click', async (event) => {
        event.preventDefault();

        try {
          await fetch('/api/auth/logout', {
            method: 'POST',
            credentials: 'same-origin'
          });
        } finally {
          location.reload();
        }
      });

      // Replace guest links with logged-in links
      accountNodes[0].replaceWith(dashboard[0]);
      accountNodes[1].replaceWith(logout[0]);

    } catch (error) {
      console.error('Account navigation error:', error);
    }
  };

  // Load published pages independently
  const loadPages = async () => {
    try {
      const response = await fetch('/api/pages', {
        credentials: 'same-origin'
      });

      if (!response.ok) return;

      const data = await response.json();

      (data?.pages || []).forEach(page => {
        const item = make(
          '/p/' + encodeURIComponent(page.slug),
          page.title
        );

        container.insertBefore(item[0], slot);
      });

    } catch (error) {
      console.error('CMS navigation error:', error);
    }
  };

  loadAccount();
  loadPages();
})();
