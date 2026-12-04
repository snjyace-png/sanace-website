var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (prefersReduced) {
  document.documentElement.classList.add('no-motion');
}

// Theme toggle -- a soft cross-fade between the old and new theme via the
// View Transitions API, instead of an instant hard cut. Falls back to a
// plain instant swap where unsupported.
var themeToggle = document.getElementById('themeToggle');
if (themeToggle) {
  themeToggle.addEventListener('click', function () {
    var current = document.documentElement.getAttribute('data-theme');
    var next = current === 'dark' ? 'light' : 'dark';

    if (!document.startViewTransition || prefersReduced) {
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('theme', next);
      return;
    }

    document.startViewTransition(function () {
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('theme', next);
    });
  });
}

// Header pill collapse past the hero (mirrors v1's hero-sentinel technique,
// v1/css/style.css): observing a 1px marker right after the hero crosses the
// viewport's top edge at exactly the right moment, unlike observing the hero
// itself.
(function () {
  var headerPill = document.querySelector('.header-pill');
  var heroSentinel = document.querySelector('.hero-sentinel');
  if (!headerPill || !heroSentinel || !('IntersectionObserver' in window)) return;

  var headerCollapseObserver = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        headerPill.classList.toggle('is-collapsed', entry.boundingClientRect.top < 0);
      });
    },
    { threshold: 0 }
  );
  headerCollapseObserver.observe(heroSentinel);
})();

// Subtle background parallax -- nudges .landing-bg-image a few px on scroll
// as the landing section passes through the viewport. Capped tightly
// (+/-10px, within the 12px oversized budget set in CSS) so the image can
// never visibly drift out of sync with the project cards positioned by
// percentage over it -- see css/style.css .landing-bg for why this is a
// separate layer rather than a plain background-image on the section.
if (!prefersReduced) {
  (function () {
    var landingBg = document.querySelector('.landing-bg');
    var landingBgImage = document.querySelector('.landing-bg-image');
    if (!landingBg || !landingBgImage) return;

    var ticking = false;

    function updateParallax() {
      ticking = false;
      var rect = landingBg.getBoundingClientRect();
      var vh = window.innerHeight;
      var total = rect.height + vh;
      var progress = total > 0 ? (vh - rect.top) / total : 0.5; // 0..1 through the section
      var centered = Math.max(-1, Math.min(1, (progress - 0.5) * 2));
      var offset = centered * 10;
      landingBgImage.style.transform = 'translateY(' + offset.toFixed(1) + 'px)';
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateParallax);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    updateParallax();
  })();
}

// Contact card parallax -- the swirl watermark (::before) and the text/link
// column drift at different rates and opposite directions on cursor move,
// a mild depth cue between the two layers. Kept tight (+/-6px) since this
// sits right above the footer, not a hero.
if (!prefersReduced && window.matchMedia('(pointer: fine)').matches) {
  (function () {
    var contactCard = document.querySelector('.contact-card');
    if (!contactCard) return;
    var maxOffset = 6;

    contactCard.addEventListener('mousemove', function (e) {
      var rect = contactCard.getBoundingClientRect();
      var relX = (e.clientX - rect.left) / rect.width - 0.5;
      var relY = (e.clientY - rect.top) / rect.height - 0.5;
      contactCard.style.setProperty('--parallax-x', (relX * maxOffset * 2).toFixed(1) + 'px');
      contactCard.style.setProperty('--parallax-y', (relY * maxOffset * 2).toFixed(1) + 'px');
    });

    contactCard.addEventListener('mouseleave', function () {
      contactCard.style.setProperty('--parallax-x', '0px');
      contactCard.style.setProperty('--parallax-y', '0px');
    });
  })();
}

// Mobile hamburger: toggles .header-mobile-menu open/closed, closes on an
// outside click or on picking a link (so it doesn't linger after navigating
// to a same-page anchor).
(function () {
  var headerPill = document.querySelector('.header-pill');
  var menuToggle = document.getElementById('headerMenuToggle');
  var mobileMenu = document.getElementById('headerMobileMenu');
  if (!headerPill || !menuToggle || !mobileMenu) return;

  function closeMenu() {
    headerPill.classList.remove('is-nav-open');
    menuToggle.setAttribute('aria-expanded', 'false');
  }

  menuToggle.addEventListener('click', function (e) {
    e.stopPropagation();
    var isOpen = headerPill.classList.toggle('is-nav-open');
    menuToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  mobileMenu.addEventListener('click', function (e) {
    if (e.target.closest('a')) closeMenu();
  });

  document.addEventListener('click', function (e) {
    if (!headerPill.contains(e.target)) closeMenu();
  });
})();

// Magnetic hover (same mechanism as v1's .pill-btn, css/style.css) --
// every clickable button/link in v2 pulls slightly toward the cursor.
if (!prefersReduced && window.matchMedia('(pointer: fine)').matches) {
  function applyMagnetic(selector, maxOffset, extraTransform) {
    document.querySelectorAll(selector).forEach(function (el) {
      el.addEventListener('mousemove', function (e) {
        var rect = el.getBoundingClientRect();
        var relX = (e.clientX - rect.left) / rect.width - 0.5;
        var relY = (e.clientY - rect.top) / rect.height - 0.5;
        var move = 'translate(' + (relX * maxOffset * 2) + 'px, ' + (relY * maxOffset * 2) + 'px)';
        el.style.transform = extraTransform ? extraTransform + ' ' + move : move;
      });
      el.addEventListener('mouseleave', function () {
        el.style.transform = '';
      });
    });
  }

  applyMagnetic('.header-contact-btn, .header-wordmark, .btn-primary, .pill-btn', 8);
  applyMagnetic('.card-link, .case-related-item, .storyboard-item, .storyboard-stack', 6, 'translateY(-4px)');
  applyMagnetic('.theme-toggle', 5);
  applyMagnetic('.hero-link, .section-marker a', 6);
  applyMagnetic('.social-text-link', 6, 'translateY(-3px)');
  applyMagnetic('.contact-cta-icon', 8);
}

// Measure each hero-name flip-letter's actual "old"/"new" glyph widths,
// so each letter's box is exactly as wide as whichever glyph it's showing
// (rather than padded out to match its widest sibling) -- the word's total
// width is allowed to shift slightly during the hover roll as a result.
function measureFlipLetters() {
  var heroName = document.querySelector('.hero-name');
  if (!heroName) return;
  var letters = Array.prototype.slice.call(heroName.querySelectorAll('.flip-letter'));
  if (!letters.length) return;

  var probe = document.createElement('span');
  var heroStyle = getComputedStyle(heroName);
  probe.style.position = 'absolute';
  probe.style.visibility = 'hidden';
  probe.style.whiteSpace = 'pre';
  probe.style.left = '-9999px';
  probe.style.top = '0';
  probe.style.fontFamily = heroStyle.fontFamily;
  probe.style.fontWeight = heroStyle.fontWeight;
  probe.style.fontSize = heroStyle.fontSize;
  probe.style.letterSpacing = heroStyle.letterSpacing;
  document.body.appendChild(probe);

  letters.forEach(function (letter) {
    var glyphs = letter.querySelectorAll('.flip-glyph');
    if (glyphs.length < 2) return;
    var oldText = glyphs[0].textContent;
    var newText = glyphs[1].textContent;

    probe.textContent = oldText;
    var wOld = probe.getBoundingClientRect().width;
    probe.textContent = newText;
    var wNew = probe.getBoundingClientRect().width;

    var pad = 2; // matches .flip-glyph's small horizontal padding
    letter.style.setProperty('--w-old', (wOld + pad) + 'px');
    letter.style.setProperty('--w-new', (wNew + pad) + 'px');
  });

  probe.remove();
}

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(measureFlipLetters);
} else {
  measureFlipLetters();
}
window.addEventListener('resize', measureFlipLetters);

// Sanjay -> Sanace hover roll: start looping on mouseenter; on mouseleave,
// don't cut the animation off mid-roll -- let each letter finish its
// current cycle (each one naturally passes back through the resting
// "Sanjay" frame once per loop) and settle there instead of snapping.
(function () {
  var heroNameEl = document.querySelector('.hero-name');
  if (!heroNameEl) return;
  var flipLetterEls = Array.prototype.slice.call(heroNameEl.querySelectorAll('.flip-letter'));
  if (!flipLetterEls.length) return;

  heroNameEl.addEventListener('mouseenter', function () {
    flipLetterEls.forEach(function (letter) {
      letter.dataset.pendingStop = '';
      letter.classList.add('is-flipping');
    });
  });

  heroNameEl.addEventListener('mouseleave', function () {
    flipLetterEls.forEach(function (letter) {
      letter.dataset.pendingStop = '1';
    });
  });

  flipLetterEls.forEach(function (letter) {
    letter.addEventListener('animationiteration', function () {
      if (letter.dataset.pendingStop === '1') {
        letter.classList.remove('is-flipping');
        letter.dataset.pendingStop = '';
      }
    });
  });

  // Auto-play the roll once on a fresh page load -- same start/settle
  // sequence as a hover-in-then-out, just triggered by us instead of the
  // pointer, so first-time visitors see the Sanjay -> Sanace reveal
  // without needing to find and hover the name.
  if (!prefersReduced) {
    flipLetterEls.forEach(function (letter) {
      letter.dataset.pendingStop = '';
      letter.classList.add('is-flipping');
    });
    setTimeout(function () {
      flipLetterEls.forEach(function (letter) {
        letter.dataset.pendingStop = '1';
      });
    }, 1600);
  }
})();

// Project card entrance animation (rise-in once, first time scrolled into view)
if (!prefersReduced && 'IntersectionObserver' in window) {
  var projectRowObserver = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          projectRowObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );
  document.querySelectorAll('.project-card').forEach(function (el) {
    projectRowObserver.observe(el);
  });
} else {
  document.querySelectorAll('.project-card').forEach(function (el) {
    el.classList.add('is-visible');
  });
}

// Contact CTA icons: clicking copies the number/email to the clipboard by
// default and shows a small popup with an explicit button to actually open
// WhatsApp/Mail, rather than redirecting immediately.
(function () {
  var items = Array.prototype.slice.call(document.querySelectorAll('.contact-cta-item'));
  if (!items.length) return;

  function closeAllPopups(except) {
    items.forEach(function (item) {
      var popup = item.querySelector('.contact-cta-popup');
      if (popup && popup !== except) popup.classList.remove('is-visible');
    });
  }

  items.forEach(function (item) {
    var link = item.querySelector('.contact-cta-icon');
    var popup = item.querySelector('.contact-cta-popup');
    var redirectBtn = item.querySelector('.contact-cta-popup-btn');
    if (!link || !popup || !redirectBtn) return;

    link.addEventListener('click', function (e) {
      e.preventDefault();
      closeAllPopups(popup);
      var copyValue = link.getAttribute('data-copy');
      if (copyValue && navigator.clipboard) {
        navigator.clipboard.writeText(copyValue).catch(function () {});
      }
      popup.classList.add('is-visible');
    });

    redirectBtn.addEventListener('click', function () {
      var redirect = link.getAttribute('data-redirect');
      popup.classList.remove('is-visible');
      if (link.target === '_blank') {
        window.open(redirect, '_blank', 'noopener');
      } else {
        window.location.href = redirect;
      }
    });
  });

  document.addEventListener('click', function (e) {
    if (!e.target.closest('.contact-cta-item')) closeAllPopups();
  });
})();

// Progressive reveal: message -> name -> contact method -> submit
(function () {
  var fieldMessage = document.getElementById('fieldMessage');
  var fieldName = document.getElementById('fieldName');
  var stepName = document.getElementById('stepName');
  var stepContact = document.getElementById('stepContact');
  var stepSubmit = document.getElementById('stepSubmit');
  var fieldContact = document.getElementById('contactValue');

  function reveal(el) {
    if (el) el.classList.add('is-visible');
  }

  if (fieldMessage && stepName) {
    fieldMessage.addEventListener('input', function () {
      if (fieldMessage.value.trim().length > 0) reveal(stepName);
    });
  }
  if (fieldName && stepContact) {
    fieldName.addEventListener('input', function () {
      if (fieldName.value.trim().length > 0) reveal(stepContact);
    });
  }
  if (fieldContact && stepSubmit) {
    fieldContact.addEventListener('input', function () {
      if (fieldContact.value.trim().length > 0) reveal(stepSubmit);
    });
  }
})();

// Contact method toggle (Email / Phone)
var contactMethodRadios = document.querySelectorAll('input[name="contactMethod"]');
var contactValueInput = document.getElementById('contactValue');
var contactValueLabel = document.getElementById('contactValueLabel');
if (contactValueInput && contactValueLabel) {
  contactMethodRadios.forEach(function (radio) {
    radio.addEventListener('change', function () {
      if (radio.value === 'Phone' && radio.checked) {
        contactValueInput.type = 'tel';
        contactValueInput.placeholder = '+91 XXXXX XXXXX';
      } else if (radio.checked) {
        contactValueInput.type = 'email';
        contactValueInput.placeholder = 'you@example.com';
      }
    });
  });
}

// Contact form submit (Web3Forms)
var contactForm = document.getElementById('contactForm');
var contactFormStatus = document.getElementById('contactFormStatus');
if (contactForm && contactFormStatus) {
  contactForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var submitBtn = contactForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    contactFormStatus.hidden = true;

    var payload = {};
    new FormData(contactForm).forEach(function (value, key) {
      payload[key] = value;
    });

    fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        contactFormStatus.hidden = false;
        if (data.success) {
          contactFormStatus.textContent = "Thanks — your message is on its way. I'll get back to you soon.";
          contactForm.reset();
        } else {
          contactFormStatus.textContent = 'Something went wrong. Please try emailing snjy.ace@gmail.com directly.';
        }
        submitBtn.disabled = false;
      })
      .catch(function () {
        contactFormStatus.hidden = false;
        contactFormStatus.textContent = 'Something went wrong. Please try emailing snjy.ace@gmail.com directly.';
        submitBtn.disabled = false;
      });
  });
}
