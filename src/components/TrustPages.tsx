import React from 'react';
import { ArrowLeft, Building2, Mail, MapPin, Megaphone, Newspaper, Phone, ShieldCheck } from 'lucide-react';
import { navigate, onLinkClick, type StaticPageId } from '../lib/router';
import { BRAND, CONTACT, PAGE_META, POLICY_UPDATED, PUBLISHER, SOCIAL_LINKS } from '../lib/trustPages';

/* ---------- small building blocks ---------- */

const Section: React.FC<{ id?: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <section id={id} className="scroll-mt-28 space-y-3">
    <h2 className="font-serif text-xl sm:text-2xl font-bold text-gray-900">{title}</h2>
    <div className="space-y-3 text-[15px] sm:text-base leading-relaxed text-gray-700">{children}</div>
  </section>
);

const Bullets: React.FC<{ items: React.ReactNode[] }> = ({ items }) => (
  <ul className="space-y-2 pl-5 list-disc marker:text-[#D90429]">
    {items.map((item, i) => (
      <li key={i}>{item}</li>
    ))}
  </ul>
);

const MailLink: React.FC<{ email: string }> = ({ email }) => (
  <a href={`mailto:${email}`} className="font-semibold text-[#D90429] hover:underline break-all">
    {email}
  </a>
);

const ExtLink: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#D90429] hover:underline">
    {children}
  </a>
);

const PageLink: React.FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => (
  <a href={to} onClick={onLinkClick(to)} className="font-semibold text-[#D90429] hover:underline">
    {children}
  </a>
);

/* ---------- pages ---------- */

const AboutPage: React.FC = () => (
  <>
    <Section title={BRAND.tagline}>
      <p>{BRAND.aboutCopy}</p>
      <p>
        We built iPulse24 for a mobile-first audience: fast pages, clear headlines, and short audio briefings and
        video explainers for readers on the move. iPulse24 is published by <strong>{PUBLISHER.name}</strong>, based in{' '}
        {CONTACT.city}.
      </p>
    </Section>

    <Section title="What we cover">
      <Bullets
        items={[
          <><strong>Kenya edition:</strong> national news, politics and governance, county affairs, business and the economy, technology, entertainment and sports.</>,
          <><strong>Global edition:</strong> international affairs, markets, science and technology, with context on what each story means for Kenya and East Africa.</>,
          <><strong>Watch &amp; Listen:</strong> daily audio briefings, podcasts, and video reports and Shorts published on our <ExtLink href={SOCIAL_LINKS.youtube}>official YouTube channel</ExtLink>.</>,
        ]}
      />
    </Section>

    <Section id="standards" title="Newsroom standards">
      <Bullets
        items={[
          <><strong>Accuracy first.</strong> We verify facts with primary sources, documents and on-the-record interviews before we publish. When a story is still developing, we say so.</>,
          <><strong>Independence.</strong> Editorial decisions are made by our editors alone. Advertisers, sponsors and partners have no say over what we cover or how.</>,
          <><strong>Clear labelling.</strong> Opinion, analysis and sponsored content are labelled as such and kept apart from news reporting. Advertising is always marked as advertising.</>,
          <><strong>Fairness.</strong> We give people and organisations that are criticised in our reporting a fair chance to respond.</>,
          <><strong>Corrections.</strong> When we get something wrong, we correct it promptly and note the correction on the story. Report an error to <MailLink email={CONTACT.editorial} />.</>,
          <><strong>Protecting sources.</strong> We protect confidential sources and treat tips with care. See our <PageLink to="/contact">contact page</PageLink> for how to reach us securely.</>,
        ]}
      />
    </Section>

    <Section title="Advertising and funding">
      <p>
        iPulse24 is free to read. We pay for our journalism through display advertising (including Google AdSense)
        and direct partnerships managed with our publisher, {PUBLISHER.name}. Read how advertising cookies work in our{' '}
        <PageLink to="/privacy-policy">Privacy &amp; Cookie Policy</PageLink>.
      </p>
    </Section>
  </>
);

const ContactCard: React.FC<{
  icon: React.ReactNode;
  title: string;
  body: string;
  email: string;
  extra?: React.ReactNode;
}> = ({ icon, title, body, email, extra }) => (
  <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-2">
    <div className="flex items-center gap-2 text-gray-900">
      <span className="w-8 h-8 rounded-lg bg-red-50 text-[#D90429] flex items-center justify-center">{icon}</span>
      <h3 className="font-bold text-sm sm:text-base">{title}</h3>
    </div>
    <p className="text-sm text-gray-600 leading-relaxed">{body}</p>
    <MailLink email={email} />
    {extra}
  </div>
);

const ContactPage: React.FC<{ onOpenAdvertiseModal: () => void }> = ({ onOpenAdvertiseModal }) => (
  <>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <ContactCard
        icon={<Newspaper className="w-4 h-4" />}
        title="Editorial desk"
        body="Questions about our coverage, corrections, right-of-reply requests and press releases."
        email={CONTACT.editorial}
      />
      <ContactCard
        icon={<Mail className="w-4 h-4" />}
        title="News tips"
        body="Saw something we should look into? Send details, documents or photos. We protect our sources."
        email={CONTACT.tips}
      />
      <ContactCard
        icon={<Megaphone className="w-4 h-4" />}
        title="Publisher & advertising"
        body={`Display campaigns, sponsored briefings, podcast sponsorships and brand partnerships via ${PUBLISHER.name}.`}
        email={CONTACT.advertising}
        extra={
          <div className="pt-1 text-xs text-gray-500 space-y-0.5">
            <p className="font-semibold text-gray-700">{PUBLISHER.name}</p>
            <p>{PUBLISHER.address}</p>
            <p>
              <a href={PUBLISHER.phoneHref} className="font-semibold text-[#D90429] hover:underline">
                {PUBLISHER.phone}
              </a>
            </p>
          </div>
        }
      />
      <ContactCard
        icon={<ShieldCheck className="w-4 h-4" />}
        title="Privacy & data requests"
        body="Access, correction or deletion of your personal data, and questions about cookies."
        email={CONTACT.privacy}
      />
    </div>

    <Section title="Publisher & advertising office">
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-2.5 text-sm text-gray-700">
        <p className="flex items-center gap-2 font-bold text-gray-900">
          <Building2 className="w-4 h-4 text-[#D90429] shrink-0" />
          <span>{PUBLISHER.name}</span>
        </p>
        <p className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
          <span>{PUBLISHER.fullAddress}</span>
        </p>
        <p className="flex items-center gap-2">
          <Phone className="w-4 h-4 text-gray-400 shrink-0" />
          <a href={PUBLISHER.phoneHref} className="font-semibold text-[#D90429] hover:underline">
            {PUBLISHER.phone}
          </a>
        </p>
        <p className="flex items-center gap-2">
          <Mail className="w-4 h-4 text-gray-400 shrink-0" />
          <MailLink email={PUBLISHER.email} />
        </p>
      </div>
    </Section>

    <Section title="Advertise with iPulse24">
      <p>
        Want to reach readers across Kenya? See our formats and rates in the media kit.
      </p>
      <button
        onClick={onOpenAdvertiseModal}
        className="inline-flex items-center gap-2 rounded-xl bg-[#D90429] hover:bg-red-700 text-white text-sm font-bold px-4 py-2.5 transition-transform active:scale-95"
      >
        <Megaphone className="w-4 h-4" /> Open the media kit
      </button>
    </Section>

    <Section title="Follow us">
      <p>
        <ExtLink href={SOCIAL_LINKS.facebook}>Facebook</ExtLink> ·{' '}
        <ExtLink href={SOCIAL_LINKS.instagram}>Instagram</ExtLink> ·{' '}
        <ExtLink href={SOCIAL_LINKS.tiktok}>TikTok</ExtLink> ·{' '}
        <ExtLink href={SOCIAL_LINKS.x}>X (Twitter)</ExtLink> ·{' '}
        <ExtLink href={SOCIAL_LINKS.youtube}>YouTube</ExtLink>
      </p>
      <p className="text-sm text-gray-500">
        iPulse24 newsroom, {CONTACT.city}. Published by {PUBLISHER.name}. We aim to reply to every message within two working days.
      </p>
    </Section>
  </>
);

const PrivacyPage: React.FC = () => (
  <>
    <Section title="Overview">
      <p>
        This policy explains what personal data iPulse24 (“we”, “us”), operated on ipulse24.com and published by{' '}
        <strong>{PUBLISHER.name}</strong> ({PUBLISHER.fullAddress}), collects when you use the site, why we collect it,
        and the choices you have. {PUBLISHER.name} acts as the data controller in line with Kenya’s Data Protection Act,
        2019 and, for readers in the EU/UK, the GDPR.
      </p>
    </Section>

    <Section title="Information we collect">
      <Bullets
        items={[
          <><strong>Reader accounts.</strong> If you create an account we store your email address and display name. Sign-in is handled by our database provider, Supabase; we never see or store your password in plain text.</>,
          <><strong>Saved stories.</strong> If you save stories, we store the list of saved articles linked to your account so you can read them on any device. You can remove them at any time.</>,
          <><strong>Messages you send us.</strong> When you email us, we keep your message and contact details to reply.</>,
          <><strong>Technical data.</strong> Like most websites, our hosting and content-delivery providers automatically log your IP address, browser type, device and the pages you request, for security and performance.</>,
          <><strong>Analytics.</strong> We may use analytics tools to understand, in aggregate, which stories are read and how the site performs. We use this data to improve our journalism and the product, not to identify you.</>,
        ]}
      />
    </Section>

    <Section id="cookies" title="Cookies and local storage">
      <p>We use a small number of cookies and browser storage entries:</p>
      <Bullets
        items={[
          <><strong>Essential:</strong> keeping you signed in (stored in your browser’s local storage by Supabase) and remembering basic preferences.</>,
          <><strong>Analytics:</strong> measuring visits and page performance, where enabled.</>,
          <><strong>Advertising:</strong> set by Google and its partners to show and measure ads (see below).</>,
        ]}
      />
      <p>
        You can block or delete cookies in your browser settings. Blocking essential storage will sign you out and
        may stop some features working.
      </p>
    </Section>

    <Section id="advertising" title="Third-party advertising and Google AdSense">
      <p>
        We show advertising to keep iPulse24 free. Third-party vendors, including Google, use cookies to serve ads
        based on your previous visits to this website and other websites.
      </p>
      <Bullets
        items={[
          <>Google’s use of advertising cookies enables it and its partners to serve ads to you based on your visits to iPulse24 and/or other sites on the internet.</>,
          <>You can opt out of personalised advertising by visiting <ExtLink href="https://www.google.com/settings/ads">Google Ads Settings</ExtLink>. You can also opt out of some third-party vendors’ use of cookies for personalised advertising at <ExtLink href="https://www.aboutads.info/choices/">aboutads.info</ExtLink>.</>,
          <>Learn more in <ExtLink href="https://policies.google.com/technologies/partner-sites">How Google uses information from sites that use its services</ExtLink>.</>,
          <>Where the law requires it (for example for visitors in the EEA, UK and Switzerland), we ask for your consent before personalised ads are shown, using a Google-certified consent tool.</>,
        ]}
      />
      <p>
        Direct-sold banners from our advertising partners are images hosted by us and do not set tracking cookies.
      </p>
    </Section>

    <Section title="Embedded content">
      <p>
        Videos are embedded from YouTube in privacy-enhanced mode (youtube-nocookie.com), and audio may be streamed
        from our podcast hosting provider. Fonts are loaded from Google Fonts. These services receive your IP address
        when they load and are governed by their own privacy policies.
      </p>
    </Section>

    <Section title="How we use your data">
      <Bullets
        items={[
          'To run your account and sync your saved stories.',
          'To reply to tips, corrections and advertising enquiries.',
          'To keep the site secure, prevent abuse and fix problems.',
          'To understand readership and improve our coverage.',
          'To show advertising that funds our journalism.',
        ]}
      />
      <p>We do not sell your personal data.</p>
    </Section>

    <Section title="Retention and security">
      <p>
        We keep account data and saved stories for as long as your account is active. If you delete your account,
        we delete or anonymise this data within 30 days, unless we must keep it to meet a legal obligation. Data is
        encrypted in transit (HTTPS) and access is limited to staff who need it.
      </p>
    </Section>

    <Section title="Your rights">
      <p>
        You have the right to access, correct, delete or move your personal data, and to object to or restrict how
        we use it. To make a request, email <MailLink email={CONTACT.privacy} /> or contact our publisher,{' '}
        <strong>{PUBLISHER.name}</strong> ({PUBLISHER.address} ·{' '}
        <a href={PUBLISHER.phoneHref} className="font-semibold text-[#D90429] hover:underline">
          {PUBLISHER.phone}
        </a>{' '}
        · <MailLink email={PUBLISHER.email} />). If you are unhappy with our response, you can complain to Kenya’s
        Office of the Data Protection Commissioner (<ExtLink href="https://www.odpc.go.ke">odpc.go.ke</ExtLink>) or
        your local data protection authority.
      </p>
    </Section>

    <Section title="Children">
      <p>
        iPulse24 is a general news service and is not directed at children under 13. We do not knowingly collect
        personal data from children.
      </p>
    </Section>

    <Section title="Changes to this policy">
      <p>
        We may update this policy as our services change. We will post the new version here with a new “last
        updated” date.
      </p>
    </Section>
  </>
);

/* ---------- layout ---------- */

interface TrustPageProps {
  page: StaticPageId;
  onOpenAdvertiseModal: () => void;
}

export const TrustPage: React.FC<TrustPageProps> = ({ page, onOpenAdvertiseModal }) => {
  const meta = PAGE_META[page];

  return (
    <article className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <a
        href="/"
        onClick={onLinkClick('/')}
        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-500 hover:text-[#D90429]"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to the front page
      </a>

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <div className="lg:col-span-8 min-w-0 space-y-8">
          <header className="space-y-3 border-b border-gray-200 pb-6">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#D90429]">iPulse24</p>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-black text-gray-900 leading-tight">{meta.title}</h1>
            <p className="text-base sm:text-lg text-gray-600 leading-relaxed">{meta.description}</p>
            {page === 'privacy' && <p className="text-xs text-gray-400">Last updated: {POLICY_UPDATED}</p>}
          </header>

          {page === 'about' && <AboutPage />}
          {page === 'contact' && <ContactPage onOpenAdvertiseModal={onOpenAdvertiseModal} />}
          {page === 'privacy' && <PrivacyPage />}
        </div>

        <aside className="lg:col-span-4">
          <nav aria-label="About iPulse24" className="lg:sticky lg:top-28 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-gray-900 mb-3">About iPulse24</h2>
            <ul className="space-y-1">
              {(Object.keys(PAGE_META) as StaticPageId[]).map((id) => {
                const active = id === page;
                return (
                  <li key={id}>
                    <a
                      href={PAGE_META[id].path}
                      onClick={onLinkClick(PAGE_META[id].path)}
                      aria-current={active ? 'page' : undefined}
                      className={`block rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                        active ? 'bg-red-50 text-[#D90429]' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                      }`}
                    >
                      {PAGE_META[id].title}
                    </a>
                  </li>
                );
              })}
            </ul>
            <button
              onClick={() => navigate('/')}
              className="mt-4 w-full rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-bold py-2.5"
            >
              Read today’s top stories
            </button>
          </nav>
        </aside>
      </div>
    </article>
  );
};
