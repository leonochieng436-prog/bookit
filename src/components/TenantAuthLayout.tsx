"use client";

import type { ReactNode } from "react";
import {
  CalendarCheck2,
  Clock3,
  UsersRound,
} from "lucide-react";
import BookitLogo from "@/components/BookitLogo";

const benefits = [
  { icon: CalendarCheck2, text: "Appointments, at a glance" },
  { icon: UsersRound, text: "Customer details, organized" },
  { icon: Clock3, text: "More time for your work" },
];

type TenantAuthLayoutProps = {
  children: ReactNode;
  titleId: string;
  formEyebrow: string;
  storyEyebrow: string;
  storyTitle: string;
  storyHighlight: string;
  storyDescription: string;
};

export default function TenantAuthLayout({
  children,
  titleId,
  formEyebrow,
  storyEyebrow,
  storyTitle,
  storyHighlight,
  storyDescription,
}: TenantAuthLayoutProps) {
  return (
    <main className="tenant-auth-page">
      <div className="tenant-auth-layout">
        <aside className="tenant-auth-story" aria-labelledby="tenant-auth-story-title">
          <BookitLogo light className="tenant-auth-brand" />

          <div className="tenant-auth-story-content">
            <span className="tenant-auth-eyebrow">{storyEyebrow}</span>
            <h2 id="tenant-auth-story-title">
              {storyTitle} <span>{storyHighlight}</span>
            </h2>
            <p>{storyDescription}</p>
            <ul className="tenant-auth-benefits">
              {benefits.map(({ icon: Icon, text }) => (
                <li key={text}>
                  <span className="tenant-auth-benefit-icon" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="tenant-auth-story-footer">
            Built for appointment-based businesses.
          </p>
        </aside>

        <section className="tenant-auth-content" aria-labelledby={titleId}>
          <div className="tenant-auth-form-wrap">
            <BookitLogo className="tenant-auth-brand tenant-auth-mobile-brand" />
            <span className="tenant-auth-form-eyebrow">{formEyebrow}</span>
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
