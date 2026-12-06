import Link from "next/link";
import type { Metadata } from "next";
import PricingPlans from "./PricingPlans";
import BackToTopButton from "@/components/BackToTopButton";
import BookitLogo from "@/components/BookitLogo";
import { getCanonicalUrl } from "@/lib/seo";
import {
  FaFacebookF,
  FaInstagram,
  FaLinkedinIn,
  FaTiktok,
  FaWhatsapp,
} from "react-icons/fa6";
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarCheck2,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  Clock3,
  CreditCard,
  Dumbbell,
  Flower2,
  GraduationCap,
  HeartHandshake,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  UserRound,
  UsersRound,
  Wrench,
  type LucideIcon,
} from "lucide-react";

const canonicalUrl = getCanonicalUrl("/");
export const metadata: Metadata = {
  robots: { index: true, follow: true },
  alternates: canonicalUrl ? { canonical: canonicalUrl } : undefined,
  openGraph: canonicalUrl ? { url: canonicalUrl } : undefined,
};

const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

function getSocialProfileUrl(value: string | undefined, variable: string) {
  const configuredUrl = value?.trim();
  if (!configuredUrl) return undefined;

  let url: URL;
  try {
    url = new URL(configuredUrl);
  } catch {
    throw new Error(`${variable} must be a valid HTTPS URL.`);
  }

  if (url.protocol !== "https:") {
    throw new Error(`${variable} must be a valid HTTPS URL.`);
  }

  return url.toString();
}

const socialProfiles = [
  {
    name: "LinkedIn",
    href: getSocialProfileUrl(process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN_URL, "NEXT_PUBLIC_SOCIAL_LINKEDIN_URL"),
    icon: FaLinkedinIn,
    mobileOnly: true,
  },
  {
    name: "Instagram",
    href: getSocialProfileUrl(process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM_URL, "NEXT_PUBLIC_SOCIAL_INSTAGRAM_URL"),
    icon: FaInstagram,
    mobileOnly: false,
  },
  {
    name: "Facebook",
    href: getSocialProfileUrl(process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK_URL, "NEXT_PUBLIC_SOCIAL_FACEBOOK_URL"),
    icon: FaFacebookF,
    mobileOnly: false,
  },
  {
    name: "TikTok",
    href: getSocialProfileUrl(process.env.NEXT_PUBLIC_SOCIAL_TIKTOK_URL, "NEXT_PUBLIC_SOCIAL_TIKTOK_URL"),
    icon: FaTiktok,
    mobileOnly: false,
  },
  {
    name: "WhatsApp",
    href: getSocialProfileUrl(process.env.NEXT_PUBLIC_SOCIAL_WHATSAPP_URL, "NEXT_PUBLIC_SOCIAL_WHATSAPP_URL"),
    icon: FaWhatsapp,
    mobileOnly: true,
  },
] as const;

function SocialProfileIcon({
  profile,
  label,
  className,
}: {
  profile: (typeof socialProfiles)[number];
  label: string;
  className?: string;
}) {
  const Icon = profile.icon;

  if (profile.href) {
    return (
      <a className={className} href={profile.href} aria-label={label} target="_blank" rel="noreferrer">
        <Icon aria-hidden="true" />
      </a>
    );
  }

  return (
    <span
      className={`social-profile-icon${className ? ` ${className}` : ""}`}
      role="img"
      aria-label={`${profile.name} profile link not configured`}
    >
      <Icon aria-hidden="true" />
    </span>
  );
}

const features: { icon: LucideIcon; title: string; description: string }[] = [
  {
    icon: CalendarCheck2,
    title: "Online booking",
    description:
      "Give customers a public page where they can browse your services, choose an available time and request an appointment.",
  },
  {
    icon: SlidersHorizontal,
    title: "Services that fit your business",
    description:
      "Add service descriptions, set your prices and choose how long each appointment takes.",
  },
  {
    icon: Clock3,
    title: "A schedule on your terms",
    description:
      "Set weekly business hours, time between appointments, minimum notice and dates you are unavailable.",
  },
  {
    icon: CalendarDays,
    title: "Bookings in one place",
    description:
      "See appointments by day and update their status as your work moves from pending to confirmed or complete.",
  },
  {
    icon: UsersRound,
    title: "Customer records",
    description:
      "Keep customer names, contact details, notes and appointment history together in your business workspace.",
  },
  {
    icon: UserRound,
    title: "Your business profile",
    description:
      "Share the details customers need, including your description, location, contact information and social link.",
  },
  {
    icon: CreditCard,
    title: "Payment status at a glance",
    description:
      "Keep track of whether a booking is unpaid, paid, refunded or marked as not requiring payment.",
  },
];

const industries: { icon: LucideIcon; name: string }[] = [
  { icon: Scissors, name: "Salons & barbers" },
  { icon: Sparkles, name: "Beauty & wellness" },
  { icon: Stethoscope, name: "Clinics & healthcare" },
  { icon: Flower2, name: "Spas & massage" },
  { icon: Dumbbell, name: "Fitness & training" },
  { icon: BriefcaseBusiness, name: "Consulting" },
  { icon: Camera, name: "Photography" },
  { icon: GraduationCap, name: "Tutoring & coaching" },
  { icon: Wrench, name: "Repair services" },
  { icon: HeartHandshake, name: "Independent professionals" },
];

const questions = [
  {
    question: "What is Bookit?",
    answer:
      "Bookit is an online appointment booking and scheduling platform. It gives your business a public booking page and a workspace to manage services, availability, customers and appointments.",
  },
  {
    question: "Who can use Bookit?",
    answer:
      "Any appointment-based business or independent professional can create a page, including salons, clinics, tutors, trainers, consultants and repair services.",
  },
  {
    question: "How does online booking work?",
    answer:
      "Customers visit your public business page, choose one of your active services, select an available date and time, and enter their contact details to request a booking.",
  },
  {
    question: "Can I add multiple services?",
    answer:
      "Yes. You can create and manage multiple services, each with its own description, price and appointment duration.",
  },
  {
    question: "Can I set my own service prices?",
    answer:
      "Yes. You set the price for each service. Prices are displayed on your booking page so customers can review them before choosing a service.",
  },
  {
    question: "Can I control my business working hours?",
    answer:
      "Yes. Set your weekly business hours, appointment interval and minimum booking notice. You can also block dates and unavailable time periods.",
  },
  {
    question: "Can I manage or cancel appointments?",
    answer:
      "You can review bookings in your dashboard and update their status, including confirming, completing or cancelling them. Customer self-service cancellation and rescheduling links are not currently available.",
  },
  {
    question: "Can customers book outside business hours?",
    answer:
      "No. Customers can choose from the available times calculated from your business hours, service duration, booking notice and existing bookings.",
  },
  {
    question: "Can I manage customer information?",
    answer:
      "Yes. Customer records are created from bookings and include contact details, notes and booking history in your business workspace.",
  },
  {
    question: "Is Bookit accessible on mobile devices?",
    answer:
      "Yes. The public booking page and business workspace are designed to adapt to smaller screens, so customers and business owners can use them on mobile.",
  },
  {
    question: "Do I need technical knowledge to use Bookit?",
    answer:
      "No. Create an account, add your business details and services, set your hours, then share your booking page link with customers.",
  },
  {
    question: "How do I get started?",
    answer:
      "Create your account to set up a business page. You can then add services and hours and start sharing your public booking link.",
  },
];

function ButtonLink({
  href,
  children,
  secondary = false,
}: {
  href: string;
  children: React.ReactNode;
  secondary?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`button-link${secondary ? " button-link-secondary" : ""}`}
    >
      {children}
    </Link>
  );
}

function HeroBookingVisual() {
  const weekdays = [
    { day: "MON", date: "24", active: true },
    { day: "TUE", date: "25", active: false },
    { day: "WED", date: "26", active: false },
    { day: "THU", date: "27", active: false },
    { day: "FRI", date: "28", active: false },
  ];

  return (
    <div
      className="hero-visual"
      role="img"
      aria-label="Bookit schedule preview with an upcoming confirmed consultation"
    >
      <div className="hero-calendar-card" aria-hidden="true">
        <div className="hero-calendar-top">
          <span className="hero-calendar-logo"><CalendarDays size={17} /></span>
          <span className="hero-calendar-brand">bookit<span>.</span></span>
          <span className="hero-calendar-status">WEEK</span>
        </div>
        <div className="hero-schedule-heading">
          <div>
            <span>YOUR WEEK</span>
            <strong>Appointments</strong>
          </div>
          <span className="hero-calendar-month">June <ChevronDown size={14} /></span>
        </div>
        <div className="hero-week-strip">
          {weekdays.map(({ day, date, active }) => (
            <div className={active ? "is-selected" : ""} key={day}>
              <span>{day}</span>
              <strong>{date}</strong>
            </div>
          ))}
        </div>
        <div className="hero-calendar-divider" />
        <div className="hero-appointment">
          <span className="hero-appointment-time"><strong>10:30</strong><small>AM</small></span>
          <span className="hero-appointment-copy"><strong>Consultation</strong><small>New client</small></span>
          <Clock3 size={17} aria-hidden="true" />
        </div>
        <div className="hero-appointment hero-appointment-muted">
          <span className="hero-appointment-time"><strong>12:00</strong><small>PM</small></span>
          <span className="hero-appointment-copy"><strong>Follow-up</strong><small>Returning client</small></span>
          <Clock3 size={17} aria-hidden="true" />
        </div>
      </div>
      <div className="hero-confirmation-card" aria-hidden="true">
        <span className="hero-confirmation-icon"><Check size={18} /></span>
        <span><strong>Booking confirmed</strong><small>Consultation · 10:30 AM</small></span>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <main id="top">
      <div className="contact-bar">
        <div className="contact-bar-inner container-wide">
          <nav className="social-links" aria-label="Social media">
            {socialProfiles.map((profile) => (
              <SocialProfileIcon
                className={profile.mobileOnly ? "social-link-mobile" : undefined}
                key={profile.name}
                label={profile.name}
                profile={profile}
              />
            ))}
          </nav>
          <div className="contact-details">
            <a href="tel:+254757308631">+254 757 308 631</a>
            <a href="mailto:leonochieng436@gmail.com">leonochieng436@gmail.com</a>
          </div>
        </div>
      </div>
      <header className="site-header">
        <div className="site-header-inner container-wide">
          <BookitLogo />
          <nav className="desktop-nav" aria-label="Main navigation">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#industries">Who it&apos;s for</a>
            <a href="#pricing">Pricing</a>
          </nav>
          <div className="header-actions">
            <Link href="/login" className="login-link">Log in</Link>
            <ButtonLink href="/register">Create a business page <ArrowRight size={16} /></ButtonLink>
          </div>
          <details className="mobile-menu">
            <summary aria-label="Open navigation menu"><span className="menu-lines" aria-hidden="true"><i /><i /></span></summary>
            <nav aria-label="Mobile navigation">
              <a href="#features">Features</a>
              <a href="#how-it-works">How it works</a>
              <a href="#industries">Who it&apos;s for</a>
              <a href="#pricing">Pricing</a>
              <Link href="/login">Log in</Link>
              <Link href="/register" className="mobile-menu-cta">Create your booking page <ArrowRight size={15} /></Link>
            </nav>
          </details>
        </div>
      </header>

      <section className="hero-section">
        <div className="hero-inner hero-layout container-wide">
          <div className="hero-copy">
            <h1>
              <span>Appointments Made</span>
              <span>Simple.</span>
              <span>Business<br className="hero-mobile-break" /> Management</span>
              <span>Made Smarter.</span>
            </h1>
            
            <div className="hero-actions">
              <ButtonLink href="/register">Get Started <ArrowRight size={17} /></ButtonLink>
              <ButtonLink href="#features" secondary>Explore Features <ArrowUpRight size={16} /></ButtonLink>
            </div>
            <p className="hero-trust-statement"><Check size={16} aria-hidden="true" />Everything you need to manage bookings in one place.</p>
          </div>
          <HeroBookingVisual />
        </div>
      </section>
      <nav className="hero-social-rail" aria-label="Bookit social profiles">
        {socialProfiles.map((profile) => (
          <SocialProfileIcon
            key={profile.name}
            label={`Bookit on ${profile.name}`}
            profile={profile}
          />
        ))}
      </nav>

      <section className="intro-section section-wrap" id="why-bookit">
        <div className="intro-heading">
          <h2>Manage appointments, customers and opening hours.</h2>
          <p className="section-lead">Customers can review your services and request an available time. Your dashboard keeps bookings, customer records and hours together.</p>
        </div>
        <div className="intro-content">
          <div className="friction-list">
            <p className="list-label">Manage these tasks in your dashboard</p>
            <ul>
              <li><span><Clock3 size={16} /></span>Going back and forth to find a time that works</li>
              <li><span><CalendarDays size={16} /></span>Juggling bookings across different places</li>
              <li><span><UsersRound size={16} /></span>Losing track of customer details and history</li>
              <li><span><SlidersHorizontal size={16} /></span>Keeping availability up to date by hand</li>
            </ul>
          </div>
          <div className="solution-card">
            <h3>Set the times customers can book.</h3>
            <p>Add your weekly hours, block time away and set how much notice a booking needs. Available times are shown on your public page.</p>
            <a href="#features" className="text-link">View Bookit features <ArrowRight size={16} /></a>
          </div>
        </div>
      </section>

      <section className="features-section" id="features">
        <div className="section-wrap">
          <div className="section-heading-row">
            <div><p className="eyebrow">What you can manage</p><h2>Manage services, hours and appointments.</h2></div>
            <p className="section-lead">Add service details, set booking availability and review incoming appointments.</p>
          </div>
          <div className="feature-grid">
            {features.map(({ icon: Icon, title, description }) => (
              <article className="feature-card" key={title}>
                <span className="feature-icon" aria-hidden="true"><Icon size={20} strokeWidth={1.8} /></span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
          <p className="feature-note">Payment statuses are tracked manually. Bookit does not process payments or send automatic reminders.</p>
        </div>
      </section>

      <section className="steps-section section-wrap" id="how-it-works">
        <div className="steps-intro">
          <h2>Set up your booking page in three steps.</h2>
          <p>Add your business details, list your services and set the hours customers can book.</p>
          <ButtonLink href="/register">Create a business page <ArrowRight size={16} /></ButtonLink>
        </div>
        <div className="steps-list">
          <article className="step-card">
            <span className="step-index">01</span><span className="step-icon"><UserRound size={20} /></span>
            <div><h3>Set up your business</h3><p>Create your account, add your business details and choose your booking preferences.</p></div>
            <span className="step-connector" aria-hidden="true" />
          </article>
          <article className="step-card">
            <span className="step-index">02</span><span className="step-icon"><SlidersHorizontal size={20} /></span>
            <div><h3>Add your services</h3><p>List what you offer, set prices and durations, and define the hours you&apos;re available.</p></div>
            <span className="step-connector" aria-hidden="true" />
          </article>
          <article className="step-card">
            <span className="step-index">03</span><span className="step-icon"><ArrowUpRight size={20} /></span>
            <div><h3>Share your booking page</h3><p>Send your page link to customers, then manage incoming appointments from your dashboard.</p></div>
          </article>
        </div>
      </section>

      <section className="industries-section" id="industries">
        <div className="section-wrap industries-inner">
          <div className="industries-heading">
            <p className="eyebrow">Who can use Bookit</p>
            <h2>For businesses that work by appointment.</h2>
            <p>Use a public booking page for services customers schedule in advance.</p>
          </div>
          <div className="industry-grid">
            {industries.map(({ icon: Icon, name }) => (
              <div className="industry-item" key={name}><Icon size={18} strokeWidth={1.8} aria-hidden="true" /><strong>{name}</strong></div>
            ))}
          </div>
        </div>
      </section>

      <section className="pricing-section section-wrap" id="pricing">
        <div className="pricing-heading">
          <div className="pricing-intro">
            <p className="eyebrow">Subscription prices in Kenyan shillings</p>
            <h2>Plan options</h2>
            <p className="section-lead">Choose monthly or annual billing. New accounts start with a 14-day Starter trial.</p>
          </div>
          <span className="pricing-proposed">Three plans</span>
        </div>
        <PricingPlans />
      </section>

      <section className="faq-section" id="faq">
        <div className="section-wrap faq-inner">
          <div className="faq-heading">
            <p className="eyebrow">Common questions</p>
            <h2>Questions about Bookit</h2>
            <p>Create a business page to list your services and booking hours.</p>
            <ButtonLink href="/register">Create a business page <ArrowRight size={16} /></ButtonLink>
          </div>
          <div className="faq-list">
            {questions.map(({ question, answer }) => (
              <details className="faq-item" key={question}>
                <summary><strong>{question}</strong><ChevronDown size={17} /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="final-cta">
        <div className="final-cta-inner container-main">
          <div className="cta-copy"><h2>Create a page customers can book from.</h2><p>Add your services and opening hours, then share your booking link with customers.</p></div>
          <div className="cta-actions">
            <ButtonLink href="/register">Create a business page <ArrowRight size={17} /></ButtonLink>
            {contactEmail ? <a href={`mailto:${contactEmail}`} className="cta-secondary">Contact us <ArrowUpRight size={15} /></a> : <Link href="/login" className="cta-secondary">Already have an account? Log in <ArrowUpRight size={15} /></Link>}
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-about"><BookitLogo light /><p>Online appointment booking for service businesses.</p></div>
          <div className="footer-links"><strong>Explore</strong><a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a></div>
          <div className="footer-links"><strong>Your Bookit</strong><Link href="/register">Create a business page</Link><Link href="/login">Log in</Link>{contactEmail && <a href={`mailto:${contactEmail}`}>Contact</a>}</div>
          <a href="#top" className="back-to-top">Back to top <ArrowUpRight size={14} /></a>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} Bookit. All rights reserved.</span><span>Built for appointment-based businesses.</span></div>
      </footer>
      <BackToTopButton />
    </main>
  );
}
