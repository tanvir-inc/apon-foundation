(() => {
  const sidebar = document.getElementById('sidebar');
  const hamburger = document.getElementById('hamburger');
  const overlay = document.getElementById('overlay');
  const navLinks = [...document.querySelectorAll('.nav-link')];
  const closeMenu = () => {
    sidebar.classList.remove('open'); overlay.classList.remove('show');
    hamburger.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open');
  };
  hamburger.addEventListener('click', () => {
    const isOpen = sidebar.classList.toggle('open');
    overlay.classList.toggle('show', isOpen);
    hamburger.setAttribute('aria-expanded', String(isOpen));
    document.body.classList.toggle('menu-open', isOpen);
  });
  overlay.addEventListener('click', closeMenu);
  navLinks.forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

  const sections = [...document.querySelectorAll('main section[id]')];
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`));
    });
  }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });
  sections.forEach(section => sectionObserver.observe(section));

  const countObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const target = Number(el.dataset.target);
      const duration = 1300;
      const start = performance.now();
      const tick = now => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(target * eased).toLocaleString('en-US');
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      countObserver.unobserve(el);
    });
  }, { threshold: 0.45 });
  document.querySelectorAll('.count').forEach(el => countObserver.observe(el));

  
const form = document.getElementById('contactForm');
const status = document.getElementById('formStatus');

if (form) {
  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (!form.reportValidity()) return;

    const button = form.querySelector('button[type="submit"]');
    const data = new FormData(form);

    button.disabled = true;
    status.textContent = 'Sending your message...';

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
  name: data.get('name'),
  email: data.get('email'),
  subject: data.get('subject'),
  message: data.get('message'),
  website: data.get('website'),
  turnstileToken: data.get('cf-turnstile-response')
})
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Unable to send your message.');
      }

      status.textContent = 'Thank you! Your message has been received.';
      form.reset();
    } catch (error) {
      status.textContent = error.message || 'Something went wrong. Please try again.';
    } finally {
      button.disabled = false;
    }
  });
}

const yearElement = document.getElementById('year');
if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
}


  // ===== PROGRAM DETAILS MODAL =====

  const programModal = document.getElementById('programModal');
  const modalTitle = document.getElementById('programModalTitle');
  const modalBody = document.getElementById('programModalBody');
  const modalClose = programModal.querySelector('.program-modal-close');
  const modalOverlay = programModal.querySelector('.program-modal-overlay');

  const programDetails = {
    education: {
      title: 'APON Education Project',
      description: 'APON works to provide basic education and nutritional support to underprivileged children, including child laborers. The initiative aims to improve access to learning and create better opportunities for children.'
    },
    vocational: {
      title: 'Vocational Training',
      description: 'APON supports people from disadvantaged communities through skills development and vocational training. The goal is to help participants build practical skills, improve their employment opportunities and move towards financial independence.'
    },
    health: {
      title: 'Health & Hygiene',
      description: 'APON supports better health and hygiene for children, families and underserved communities through health-related assistance and awareness initiatives.'
    },
    relief: {
      title: 'Disaster & Relief',
      description: 'APON provides humanitarian assistance and relief materials to people affected by natural disasters and emergencies, helping vulnerable communities meet their basic needs.'
    },
    climate: {
      title: 'Environment & Climate Change',
      description: 'APON works on community-focused environmental sustainability and climate resilience initiatives to support awareness and stronger, more resilient communities.'
    },
    research: {
      title: 'Research & Development',
      description: 'Research and development support APON’s broader community development work, helping inform initiatives and improve the organization’s approach to social challenges.'
    },
    women: {
      title: 'Women Empowerment',
      description: 'APON supports women’s self-reliance through skills development, awareness and opportunities that can help women strengthen their livelihoods and financial independence.'
    }
  };

  let previousFocus = null;

  // Open the matching program
  document.querySelectorAll('.program-card a[data-program]').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();

      const program = programDetails[link.dataset.program];
      if (!program) return;

      previousFocus = link;

      modalTitle.textContent = program.title;
      modalBody.innerHTML = `<p>${program.description}</p>`;

      programModal.hidden = false;
      document.body.classList.add('modal-open');

      modalClose.focus();
    });
  });

  // Close modal
  function closeProgramModal() {
    programModal.hidden = true;
    document.body.classList.remove('modal-open');

    if (previousFocus) {
      previousFocus.focus();
    }
  }

  modalClose.addEventListener('click', closeProgramModal);
  modalOverlay.addEventListener('click', closeProgramModal);

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !programModal.hidden) {
      closeProgramModal();
    }
  });

  
})();
