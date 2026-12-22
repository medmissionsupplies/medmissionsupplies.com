import OptimizedImage from "./OptimizedImage.jsx";
import React, { useState, useRef } from "react";
import { version } from "../package.json";
import { CONTACT_ENDPOINT, sendInquiry } from "./contact-service.mjs";
import { currentCampaign } from "./campaign-reference.mjs";
import { pageKey } from "./page-navigation.mjs";
import {
  Button,
  Header,
  HeaderName,
  HeaderNavigation,
  HeaderMenuItem,
  HeaderMenuButton,
  SideNav,
  SideNavItems,
  SideNavLink,
  SkipToContent,
  Theme,
  Select,
  SelectItem,
  TextInput,
  TextArea,
  InlineNotification,
} from "@carbon/react";
import { ArrowRight, ArrowUpRight, Checkmark } from "@carbon/icons-react";

import {
  Action,
  ExploreHero,
  NewHome,
  EquipmentCatalog,
  EquipmentDetail,
  Articles,
  ArticleDetail,
  Services,
} from "./Explore.jsx";
import { equipment } from "./catalog.mjs";
import { articles } from "./articles.mjs";
import { routes } from "./routes.mjs";

const navigation = [
  ["offerings", "Equipment catalog"],
  ["services", "How we help"],
  ["articles", "Buying guides"],
  ["about", "About us"],
  ["contact", "Contact"],
];
export const pageFromPath = (path) => pageKey(path) || "not-found";

function SiteHeader({ page }) {
  const activePage = page.startsWith("equipment-")
    ? "offerings"
    : page.startsWith("article-")
      ? "articles"
      : page;
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const navigationRef = useRef(null);
  const closeMenu = () => {
    setOpen(false);
    menuRef.current?.focus();
  };
  React.useEffect(() => {
    setOpen(false);
  }, [page]);
  React.useEffect(() => {
    if (open) navigationRef.current?.querySelector("a")?.focus();
  }, [open]);
  React.useEffect(() => {
    const desktop = window.matchMedia("(min-width: 66rem)");
    const resetMenu = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", resetMenu);
    return () => desktop.removeEventListener("change", resetMenu);
  }, []);
  return (
    <>
      <Header
        aria-label="Med Mission Supplies"
        className="site-header"
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.preventDefault();
            closeMenu();
          }
        }}
      >
        <SkipToContent href="#main-content" />
        <HeaderMenuButton
          ref={menuRef}
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-controls="mobile-navigation"
          aria-expanded={open}
          isActive={open}
          onClick={() => setOpen(!open)}
        />
        <HeaderName href="/index.html" prefix="" className="brand">
          <OptimizedImage sizes="56px" loading="eager" src="/assets/mms-logo.png" alt="" width="56" height="56" />
          <span>
            Med Mission<span className="brand-second">Supplies</span>
          </span>
        </HeaderName>
        <HeaderNavigation aria-label="Main navigation">
          {navigation
            .filter(([id]) => id !== "contact")
            .map(([id, label]) => (
              <HeaderMenuItem
                key={id}
                href={`/${id}.html`}
                isCurrentPage={activePage === id}
                aria-current={activePage === id ? "page" : undefined}
              >
                {label}
              </HeaderMenuItem>
            ))}
        </HeaderNavigation>
        <div data-language-slot="" />
        <a className="header-quote" href="/contact.html">
          Get a quote <ArrowUpRight size={18} />
        </a>
        <SideNav
          ref={navigationRef}
          id="mobile-navigation"
          aria-label="Mobile navigation"
          aria-hidden={!open}
          expanded={open}
          isPersistent={false}
          addFocusListeners={false}
          addMouseListeners={false}
          onOverlayClick={closeMenu}
          onBlur={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget) &&
              event.relatedTarget !== menuRef.current
            )
              setOpen(false);
          }}
        >
          <SideNavItems>
            {navigation.map(([id, label]) => (
              <SideNavLink
                key={id}
                href={`/${id}.html`}
                isActive={activePage === id}
                aria-current={activePage === id ? "page" : undefined}
                onClick={closeMenu}
              >
                {label}
              </SideNavLink>
            ))}
          </SideNavItems>
        </SideNav>
      </Header>
    </>
  );
}

function SiteFooter() {
  return (
    <footer className="clean-footer">
      <div className="content-width">
        <div className="footer-topline">
          <a className="footer-logo" href="/index.html">
            <OptimizedImage sizes="40px" src="/assets/mms-logo.png" alt="" width="40" height="40" />
            Med Mission Supplies
          </a>
          <nav aria-label="Footer">
            <a href="/about.html">About us</a>
            <a href="/employment.html">Careers</a>
            <a href="/articles.html">Buying guides</a>
            <a href="/measurement.html">Privacy &amp; measurement</a>
            <a href="/contact.html">Contact</a>
            <a
              href="https://www.linkedin.com/company/med-mission-supplies"
              target="_blank"
              rel="noopener noreferrer"
            >
              LinkedIn<span className="sr-only"> (opens in a new tab)</span>
              <ArrowUpRight size={14} />
            </a>
          </nav>
        </div>
        <p>
          © {new Date().getFullYear()} Med Mission Supplies{" "}
          <span className="site-version">v{version}</span>
          <a className="photo-credits" href="/licenses/Photography.txt">
            Photo credits
          </a>
        </p>
      </div>
    </footer>
  );
}

function About() {
  return (
    <div className="about-editorial-page content-width">
      <header className="about-editorial-masthead">
        <p className="about-eyebrow">About Med Mission Supplies</p>
        <h1>Equipment that helps<br />care go further.</h1>
        <p>Serving clinics and mission hospitals with essential medical equipment, practical support and a shared purpose.</p>
      </header>
      <div className="about-editorial-story">
        <figure className="about-editorial-equipment">
          <OptimizedImage
            src="/assets/photos/anesthesia.jpg"
            alt="An anesthesia workstation with a patient monitor"
            sizes="(max-width: 640px) 90vw, (max-width: 1280px) 45vw, 545px"
            loading="eager"
            fetchPriority="high"
          />
          <figcaption>Reliable equipment. More room to focus on patients.</figcaption>
        </figure>
        <div className="about-editorial-body">
          <p className="about-eyebrow">Our purpose</p>
          <h2>You focus on care.<br />We help with the equipment.</h2>
          <p>Med Mission Supplies began with a simple mission: help clinics and mission hospitals in underserved regions get the medical tools they need, without high costs or complicated logistics.</p>
          <p>From finding equipment to hands-on training and ongoing remote support, we help local teams build the confidence to operate and maintain their devices.</p>
          <a className="about-editorial-contact" href="/contact.html">Talk to our team <ArrowUpRight size={18} /></a>
        </div>
      </div>
      <section className="about-editorial-people" aria-labelledby="team-heading">
        <h2 id="team-heading">The people <br />behind the work.</h2>
        <div className="about-editorial-roster">
          {[
            ["Lynette Hwang", "Founder & CEO"],
            ["Vincent Larkin", "Director of Operations"],
            ["John Landman", "Assistant Programmer"],
            ["Jon Hurt", "Mechanical team"],
            ["Bravin Ratinpal", "Biomed"],
            ["Keitur Rolando", "Maintenance"],
            ["Ryan Nguyen", "Digital media"],
          ].map(([name, role]) => (
            <article key={name}>
              <h3>{name}</h3>
              <p>{role}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

const CAREER_AREAS = [
  "Biomedical / service technician",
  "Logistics & operations",
  "Sourcing & sales",
  "Clinical advisor",
  "Volunteer",
  "Something else",
];

function CareersForm() {
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  const notificationRef = useRef(null);
  const submitting = useRef(false);
  React.useEffect(() => {
    if (state === "success" || state === "error") notificationRef.current?.focus();
  }, [state]);
  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    if (String(data.get("_gotcha") || "")) return;
    const campaign = currentCampaign();
    if (campaign) data.set("campaign_reference", campaign);
    submitting.current = true;
    setError("");
    setState("submitting");
    try {
      await sendInquiry(data);
      window.dispatchEvent(new CustomEvent("site-metric", { detail: "inquiry_accepted" }));
      form.reset();
      setState("success");
    } catch {
      setError("We couldn’t confirm delivery. Your answers are still here. Try again, or email team@medmissionsupplies.com.");
      setState("error");
    } finally {
      submitting.current = false;
    }
  }
  return (
    <section className="careers-apply content-width" aria-labelledby="apply-heading">
      {state === "success" ? (
        <div className="careers-form form-success" ref={notificationRef} tabIndex={-1} role="status">
          <div className="success-mark"><Checkmark size={32} /></div>
          <h2 id="apply-heading">Thank you for applying.</h2>
          <p>Your application has been sent to Med Mission Supplies. We read every application and reply by email.</p>
          <Button kind="tertiary" onClick={() => setState("idle")}>Send another application</Button>
        </div>
      ) : (
        <form className="careers-form" action={CONTACT_ENDPOINT} method="POST" onSubmit={submit} aria-busy={state === "submitting"}>
          <input type="hidden" name="inquiry_type" value="careers" />
          <input type="hidden" name="_subject" value="Careers application" />
          <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" className="honeypot" aria-hidden="true" />
          <h2 id="apply-heading">Apply to join the team.</h2>
          <p className="careers-intro">Tell us a little about yourself. We read every application and reply by email.</p>
          <div className="careers-row">
            <label>Your name<input type="text" name="name" autoComplete="name" required maxLength={160} /></label>
            <label>Email address<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
          </div>
          <div className="careers-row">
            <label>Area of interest
              <select name="role_interest" required defaultValue="">
                <option value="">Choose one</option>
                {CAREER_AREAS.map((area) => <option key={area} value={area}>{area}</option>)}
              </select>
            </label>
            <label><span>Résumé or LinkedIn link <span className="opt">(optional)</span></span><input type="url" name="resume_link" placeholder="https://" maxLength={500} /></label>
          </div>
          <label>Why do you want to work with us?<textarea name="message" rows={5} required maxLength={4000} /></label>
          {state === "error" && (
            <p className="careers-error" ref={notificationRef} tabIndex={-1} role="alert">{error}</p>
          )}
          <div className="careers-actions">
            <button type="submit" className="mms-action" disabled={state === "submitting"}>
              {state === "submitting" ? "Sending application…" : "Send application"}
              <ArrowRight size={20} />
            </button>
            <a className="text-link" href="https://www.linkedin.com/company/med-mission-supplies">
              Or follow us on LinkedIn <ArrowUpRight size={16} />
            </a>
          </div>
        </form>
      )}
    </section>
  );
}

function Employment() {
  return (
    <>
      <ExploreHero
        title="Make your work matter."
        description="Help hospitals and clinics get the equipment and support they need."
        image="laboratory"
      />
      <CareersForm />
    </>
  );
}

export function inquiryFromSearch(search = "") {
  const params = new URLSearchParams(search);
  const requested = params.get("equipment");
  const aliases = {
    "Ultrasound equipment": "Ultrasound systems",
    "EKG machines": "Monitors, ECG & defibrillators",
    "Portable X-ray units": "X-ray & C-arm systems",
  };
  const title = aliases[requested] || requested;
  const topic = params.get("topic");
  const guide = articles.find(item => item.id === params.get("guide"));
  if (guide)
    return "I’d like to discuss your guide: " + guide.title + "\n\nFacility and location:\nMy question:\nBudget and timing:\n";
  if (equipment.some((item) => item.title === title))
    return topic === "service"
      ? "I’d like to discuss service for " +
          title +
          ".\n\nFacility and location:\nManufacturer / model:\nSupport needed:\n"
      : "I’d like to discuss " +
          title +
          ".\n\nFacility and location:\nRequirements and quantity:\nBudget and timing:\n";
  const messages = {
    physician:
      "I’d like a free physician-to-physician equipment consultation.\n\nFacility and department:\nEquipment or options I’m considering:\nMy question:\n",
    materials:
      "I’d like free materials management support.\n\nFacility and location:\nEquipment list or purchasing question:\nBudget and timing:\n",
    quote:
      "I’d like equipment options and pricing for our facility.\n\nEquipment or exams needed:\nFacility and location:\n",
    careers: "I’m writing about working with the Med Mission Supplies team.\n\nMy question:\n",
    charitable:
      "I’d like to discuss charitable pricing for our project.\n\nOrganization and mission:\nEquipment needed:\nDestination:\nBudget and timing:\n",
    service:
      "I’d like help with an equipment service request.\n\nManufacturer / model:\nFacility and location:\nSupport needed:\n",
    support:
      "I’d like equipment support.\n\nEquipment and question:\nFacility and location:\n",
    procure:
      "I’d like help procuring hospital equipment.\n\nEquipment list:\nDestination:\nBudget and timing:\n",
  };
  return messages[topic] || "";
}

function inquiryTypeFromSearch(search = "") {
  const params = new URLSearchParams(search);
  const topic = params.get("topic");
  if (topic === "service" || topic === "careers") return topic;
  if (["procure", "quote", "charitable"].includes(topic) || equipment.some(item => item.title === params.get("equipment"))) return "equipment";
  return "";
}

function ContactForm({ search, draft }) {
  const [state, setState] = useState("idle");
  const [fieldErrors, setFieldErrors] = useState({});
  const [inquiryType, setInquiryType] = useState(() => draft?.inquiry_type ?? inquiryTypeFromSearch(search));
  const [inquiry, setInquiry] = useState(
    () => draft?.message ?? inquiryFromSearch(search),
  );
  const notificationRef = useRef(null);
  const submitting = useRef(false);
  // Direct visits hydrate static HTML first; client navigation already has its query.
  React.useEffect(() => {
    if (search === undefined && !draft) {
      setInquiry(inquiryFromSearch(window.location.search));
      setInquiryType(inquiryTypeFromSearch(window.location.search));
    }
  }, []);
  React.useEffect(() => {
    if (state === "success" || state === "error")
      notificationRef.current?.focus();
  }, [state]);
  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const campaign = currentCampaign();
    if (campaign) data.set("campaign_reference", campaign);
    const errors = {};
    if (!String(data.get("name") || "").trim())
      errors.name = "Enter your name.";
    if (!String(data.get("message") || "").trim())
      errors.message = "Tell us how we can help.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      form.elements[Object.keys(errors)[0]].focus();
      return;
    }
    submitting.current = true;
    setState("submitting");
    try {
      await sendInquiry(data);
      window.dispatchEvent(new CustomEvent("site-metric", { detail: "inquiry_accepted" }));
      setState("success");
      form.reset();
      setInquiry("");
      setInquiryType("");
    } catch {
      setState("error");
    } finally {
      submitting.current = false;
    }
  }
  if (state === "success")
    return (
      <div
        className="form-success"
        ref={notificationRef}
        tabIndex={-1}
        role="status"
      >
        <div className="success-mark">
          <Checkmark size={32} />
        </div>
        <h2>Thank you for reaching out.</h2>
        <p>
          Your message has been sent to Med Mission Supplies. Our team will
          follow up by email.
        </p>
        <Button kind="tertiary" onClick={() => setState("idle")}>
          Send another message
        </Button>
      </div>
    );
  const emailSubject = inquiryType === "service" ? "Equipment service inquiry" :
    inquiryType === "careers" ? "Careers inquiry" : "Equipment inquiry";
  const emailHref = "mailto:team@medmissionsupplies.com?subject=" + encodeURIComponent(emailSubject);
  return (
    <form
      className="contact-form"
      action={CONTACT_ENDPOINT}
      method="POST"
      onSubmit={submit}
      aria-busy={state === "submitting"}
    >
      <Select id="inquiry-type" name="inquiry_type" labelText="How can we help?" value={inquiryType} onChange={(event) => setInquiryType(event.target.value)}>
        <SelectItem value="" text="General inquiry" />
        <SelectItem value="equipment" text="Equipment options or quote" />
        <SelectItem value="service" text="Equipment service or repair" />
        <SelectItem value="careers" text="Working with MMS" />
      </Select>
      <TextInput
        id="name"
        name="name"
        labelText="Your name"
        autoComplete="name"
        defaultValue={draft?.name ?? ""}
        required
        maxLength={160}
        invalid={!!fieldErrors.name}
        invalidText={fieldErrors.name}
        onChange={() =>
          setFieldErrors((errors) => ({ ...errors, name: undefined }))
        }
      />
      <TextInput
        id="email"
        name="email"
        type="email"
        labelText="Email address"
        autoComplete="email"
        defaultValue={draft?.email ?? ""}
        required
        maxLength={254}
      />
      <TextArea
        id="message"
        name="message"
        labelText="What can we help you with?"
        helperText={inquiryType === "equipment" ? "Tell us what your facility needs. A budget or model is helpful, but optional." : undefined}
        rows={6}
        required
        maxLength={6000}
        value={inquiry}
        onChange={(event) => {
          setInquiry(event.target.value);
          setFieldErrors((errors) => ({ ...errors, message: undefined }));
        }}
        invalid={!!fieldErrors.message}
        invalidText={fieldErrors.message}
      />
      <details className="form-privacy">
        <summary>Privacy and inquiry handling</summary>
          <p>We keep private daily page, article and click totals and counts of accepted form submissions. These counters contain no names, contact details, message text or visitor IDs. Accepted does not confirm mailbox receipt or a qualified lead. Do Not Track and Global Privacy Control disable optional counting.</p>
        <p>
          We use Formspree to process your inquiry. When you arrive through one of
          our marketing links, a general source label may accompany your message so
          we can understand which channels help. This browser reference is valid for
          up to 30 minutes. We respect Do Not Track and Global Privacy Control.
          Your inquiry is not sent to advertising platforms.
        </p>
      </details>
      {state === "error" && (
        <div ref={notificationRef} tabIndex={-1}>
          <InlineNotification
            kind="error"
            title="We couldn’t confirm delivery."
            subtitle="Your message is still here. Try again, or email our team directly using the link below."
            hideCloseButton
            lowContrast
          />
          <a
            className="text-link form-fallback"
            href={emailHref}
          >
            Email team@medmissionsupplies.com <ArrowUpRight size={16} />
          </a>
        </div>
      )}
      <Button
        type="submit"
        renderIcon={ArrowRight}
        disabled={state === "submitting"}
      >
        {state === "submitting" ? "Sending inquiry…" : "Send inquiry"}
      </Button>
      {state !== "error" && <p className="contact-email-option">Prefer email? <a href={emailHref}>team@medmissionsupplies.com</a></p>}
    </form>
  );
}

function Contact({ search, draft }) {
  return (
    <>
      <ExploreHero
        title="Contact Med Mission Supplies."
        description="Tell us what your facility needs. Ask about equipment options, request service, or contact our team with another question."
        image="ultrasound"
        compact
      />
      <section className="contact-layout content-width">
        <div className="contact-form-panel">
          <ContactForm search={search} draft={draft} />
        </div>
      </section>
    </>
  );
}

function NotFound() {
  return (
    <section className="not-found section-space site-width">
      <h1>Page not found.</h1>
      <p>The page you’re looking for isn’t here.</p>
      <Button href="/index.html" renderIcon={ArrowRight}>
        Go to the homepage
      </Button>
    </section>
  );
}

export function App({
  page = "index",
  search,
  entry = "initial",
  contactDraft,
}) {
  const route = routes.find((item) => item.key === page);
  const Page =
    {
      index: NewHome,
      offerings: EquipmentCatalog,
      services: Services,
      articles: Articles,
      about: About,
      employment: Employment,
      contact: Contact,
    }[page] || NotFound;
  const content = route?.equipmentId ? (
    <EquipmentDetail
      item={equipment.find((item) => item.id === route.equipmentId)}
    />
  ) : route?.articleId ? (
    <ArticleDetail
      item={articles.find((item) => item.id === route.articleId)}
    />
  ) : (
    <Page search={search} draft={contactDraft} />
  );
  return (
    <Theme theme="white" className="mms-site">
      <SiteHeader page={page} />
      <div
        key={entry}
        className={`page-content${page === "index" ? " home-page" : ""}`}
        style={{ viewTransitionName: `mms-${page}` }}
      >
        <main id="main-content" tabIndex={-1}>
          {content}
        </main>
        <SiteFooter />
      </div>
    </Theme>
  );
}
