/* Tamzid Azad · Live CMS hydration + scroll interactions.
   Keeps static HTML as instant SEO/offline fallback and hydrates live published
   content from https://secondinstinct.ca/api/content/tamzid-azad. */

const CMS_ENDPOINT = "https://secondinstinct.ca/api/content/tamzid-azad";
const CMS_ORIGIN = "https://secondinstinct.ca";

function sendAnalyticsEvent(payload) {
  void fetch(CMS_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
    credentials: "omit",
  }).catch(() => {});
}

function analyticsReferrer() {
  if (!document.referrer) return "Direct";
  try {
    return new URL(document.referrer).hostname || "Direct";
  } catch {
    return "Direct";
  }
}

function trackPageview() {
  sendAnalyticsEvent({
    eventType: "pageview",
    path: location.pathname || "/",
    referrer: analyticsReferrer(),
    device: window.innerWidth < 768 ? "mobile" : "desktop",
  });
}

if (document.readyState === "complete") {
  trackPageview();
} else {
  window.addEventListener("load", trackPageview, { once: true });
}

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target.closest("a.button, a.text-link, a.project, .nav-contact") : null;
  if (!target) return;
  sendAnalyticsEvent({
    eventType: "cta_click",
    path: location.pathname || "/",
    label: target.textContent.trim().slice(0, 80),
  });
});

// Current year in the footer.
const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Header gets a hairline border once the page scrolls.
(function () {
  const header = document.querySelector(".site-header");
  if (!header) return;
  const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
})();

function observeReveals() {
  const items = document.querySelectorAll("[data-reveal]");
  if (!items.length) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("in"));
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
  );

  items.forEach((el) => io.observe(el));
}
observeReveals();

function resolveMediaUrl(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("/api/")) {
    return `${CMS_ORIGIN}${trimmed}`;
  }
  return trimmed;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Live CMS hydration from Second Instinct CMS
(async function hydrateFromCms() {
  try {
    const res = await fetch(CMS_ENDPOINT, { cache: "no-store" });
    if (!res.ok) return;
    const c = await res.json();
    if (!c || typeof c !== "object") return;

    // 1. SEO
    if (c.settings?.seo?.title) {
      document.title = c.settings.seo.title;
    }
    if (c.settings?.seo?.description) {
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute("content", c.settings.seo.description);
    }

    // 2. Header & Navigation
    if (c.nav) {
      const wmSpan = document.querySelector(".wordmark span");
      if (wmSpan && c.nav.wordmark) wmSpan.textContent = c.nav.wordmark;
      const wmImg = document.querySelector(".wordmark img");
      if (wmImg && c.nav.logo) wmImg.src = resolveMediaUrl(c.nav.logo);

      const navEl = document.querySelector(".site-header nav");
      if (navEl && Array.isArray(c.nav.links)) {
        const contactHref = c.nav.contactHref || "mailto:tamzidazad1@gmail.com";
        const contactLabel = c.nav.contactLabel || "Contact";
        const linksMarkup = c.nav.links
          .map((l) => `<a href="${escapeHtml(l.href || "#")}">${escapeHtml(l.label || "")}</a>`)
          .join("");
        navEl.innerHTML = `${linksMarkup}<a class="nav-contact" href="${escapeHtml(contactHref)}">${escapeHtml(contactLabel)}</a>`;
      }
    }

    // 3. Hero
    if (c.hero) {
      const heroSec = document.querySelector(".hero");
      if (heroSec) {
        const eb = heroSec.querySelector(".eyebrow");
        if (eb && c.hero.eyebrow !== undefined) eb.textContent = c.hero.eyebrow;
        const h1 = heroSec.querySelector("h1");
        if (h1 && c.hero.title !== undefined) h1.textContent = c.hero.title;
        const intro = heroSec.querySelector(".hero-intro");
        if (intro && c.hero.intro !== undefined) intro.innerHTML = c.hero.intro;

        const pBtn = heroSec.querySelector(".button-primary");
        if (pBtn && c.hero.primaryCta) {
          if (c.hero.primaryCta.label) pBtn.textContent = c.hero.primaryCta.label;
          if (c.hero.primaryCta.href) pBtn.setAttribute("href", c.hero.primaryCta.href);
        }
        const sBtn = heroSec.querySelector(".text-link");
        if (sBtn && c.hero.secondaryCta) {
          if (c.hero.secondaryCta.href) sBtn.setAttribute("href", c.hero.secondaryCta.href);
          if (c.hero.secondaryCta.label) {
            sBtn.innerHTML = `${escapeHtml(c.hero.secondaryCta.label)} <span aria-hidden="true">&#8599;</span>`;
          }
        }
        const img = heroSec.querySelector(".hero-photo img");
        if (img) {
          if (c.hero.image) img.src = resolveMediaUrl(c.hero.image);
          if (c.hero.imageAlt !== undefined) img.alt = c.hero.imageAlt;
        }
      }
    }

    // 4. Proof Metrics
    if (Array.isArray(c.proof?.items) && c.proof.items.length) {
      const proofEl = document.querySelector(".proof");
      if (proofEl) {
        proofEl.innerHTML = c.proof.items
          .map((m) => `<div><strong>${escapeHtml(m.value || "")}</strong><span>${escapeHtml(m.label || "")}</span></div>`)
          .join("");
      }
    }

    // 5. Selected Work
    if (c.work) {
      const workSec = document.querySelector(".work");
      if (workSec) {
        const eb = workSec.querySelector(".section-heading .eyebrow");
        if (eb && c.work.eyebrow !== undefined) eb.textContent = c.work.eyebrow;
        const h2 = workSec.querySelector("#work-title");
        if (h2 && c.work.heading !== undefined) h2.textContent = c.work.heading;

        const grid = workSec.querySelector(".project-grid");
        if (grid && Array.isArray(c.work.projects) && c.work.projects.length) {
          grid.innerHTML = c.work.projects
            .map((p) => {
              const isMnc = p.kind === "mnc" || (!p.image && /coffee/i.test(p.title || ""));
              const visual = isMnc
                ? `<div class="project-visual mnc-visual" aria-hidden="true">
                    <svg viewBox="0 0 160 160">
                      <circle cx="74" cy="80" r="66" fill="none" stroke="currentColor" stroke-width="3"/>
                      <circle cx="74" cy="80" r="39" fill="none" stroke="currentColor" stroke-width="5" opacity=".58"/>
                      <path d="M115 80h18" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" opacity=".58"/>
                    </svg>
                    <span>${escapeHtml(p.title || "My Next Coffee")}</span>
                  </div>`
                : `<div class="project-visual">
                    <img src="${escapeHtml(resolveMediaUrl(p.image || "/media/doodlepad/doodlepad-laptop.webp"))}" width="1774" height="887" loading="lazy" decoding="async" alt="${escapeHtml(p.title || "")}">
                  </div>`;
              return `<a class="project in" href="${escapeHtml(p.href || "#")}" target="_blank" rel="noopener" data-reveal>
                ${visual}
                <div class="project-copy">
                  <div>
                    <h3>${escapeHtml(p.title || "")}</h3>
                    <p>${escapeHtml(p.subtitle || "")}</p>
                  </div>
                  <span class="project-arrow" aria-hidden="true">&#8599;</span>
                </div>
              </a>`;
            })
            .join("");
        }
      }
    }

    // 6. Experience
    if (c.experience) {
      const expSec = document.querySelector(".experience");
      if (expSec) {
        const eb = expSec.querySelector(".experience-intro .eyebrow");
        if (eb && c.experience.eyebrow !== undefined) eb.textContent = c.experience.eyebrow;
        const h2 = expSec.querySelector("#experience-title");
        if (h2 && c.experience.heading !== undefined) h2.textContent = c.experience.heading;

        const list = expSec.querySelector(".experience-list");
        if (list && Array.isArray(c.experience.roles) && c.experience.roles.length) {
          list.innerHTML = c.experience.roles
            .map(
              (r) => `<div class="experience-row">
                <span class="year">${escapeHtml(r.year || "")}</span>
                <div><strong>${escapeHtml(r.company || "")}</strong><span>${escapeHtml(r.area || "")}</span></div>
              </div>`
            )
            .join("");
        }
      }
    }

    // 7. Teaching
    if (c.teaching) {
      const tInner = document.querySelector(".teaching-inner");
      if (tInner) {
        const eb = tInner.querySelector(".eyebrow");
        if (eb && c.teaching.eyebrow !== undefined) eb.textContent = c.teaching.eyebrow;
        const h2 = tInner.querySelector("#teaching-title");
        if (h2 && c.teaching.heading !== undefined) h2.textContent = c.teaching.heading;
        const p = tInner.querySelector("p:last-child");
        if (p && c.teaching.body !== undefined) p.innerHTML = c.teaching.body;
      }
    }

    // 8. Recognition
    if (c.recognition) {
      const recSec = document.querySelector(".recognition");
      if (recSec) {
        const eb = recSec.querySelector("#recognition-title");
        if (eb && c.recognition.eyebrow !== undefined) eb.textContent = c.recognition.eyebrow;
        const p = recSec.querySelector("p:last-child");
        if (p) {
          let line = "";
          if (Array.isArray(c.recognition.items) && c.recognition.items.length) {
            line = c.recognition.items.join(" · ");
          } else if (Array.isArray(c.recognition.list) && c.recognition.list.length) {
            line = c.recognition.list.map((r) => r.title).filter(Boolean).join(" · ");
          }
          if (line) p.textContent = line;
        }
      }
    }

    // 9. Contact
    if (c.contact) {
      const cInner = document.querySelector(".contact-inner");
      if (cInner) {
        const eb = cInner.querySelector(".eyebrow");
        if (eb && c.contact.eyebrow !== undefined) eb.textContent = c.contact.eyebrow;
        const h2 = cInner.querySelector("#contact-title");
        if (h2 && c.contact.heading !== undefined) h2.textContent = c.contact.heading;
        const btn = cInner.querySelector(".button-primary");
        if (btn) {
          const href = c.contact.ctaHref || (c.contact.email ? `mailto:${c.contact.email}` : "mailto:tamzidazad1@gmail.com");
          const label = c.contact.ctaLabel || c.contact.email || "tamzidazad1@gmail.com";
          btn.setAttribute("href", href);
          btn.innerHTML = `${escapeHtml(label)} <span aria-hidden="true">&#8599;</span>`;
        }
      }
    }

    // 10. Footer
    if (c.footer) {
      const foot = document.querySelector("footer");
      if (foot) {
        const spans = foot.querySelectorAll(":scope > span");
        const yr = new Date().getFullYear();
        if (spans[0] && c.footer.copyrightName) {
          spans[0].innerHTML = `&copy; <span id="year">${yr}</span> ${escapeHtml(c.footer.copyrightName)}`;
        }
        if (spans[1] && c.footer.locations) {
          spans[1].textContent = c.footer.locations;
        }
      }
    }

    // 11. Section Visibility (_hiddenSections)
    if (Array.isArray(c._hiddenSections)) {
      const hiddenSet = new Set(c._hiddenSections.map(String));
      document.querySelectorAll("[data-section-key]").forEach((secEl) => {
        const key = secEl.getAttribute("data-section-key");
        secEl.hidden = hiddenSet.has(key);
      });
    }

    // 12. Section Ordering (_sectionOrder) inside <main id="main">
    if (Array.isArray(c._sectionOrder) && c._sectionOrder.length) {
      const mainEl = document.getElementById("main");
      if (mainEl) {
        c._sectionOrder.forEach((key) => {
          const secEl = mainEl.querySelector(`:scope > [data-section-key="${key}"]`);
          if (secEl) mainEl.appendChild(secEl);
        });
      }
    }
  } catch {
    // Offline fallback: static HTML remains untouched.
  }
})();
