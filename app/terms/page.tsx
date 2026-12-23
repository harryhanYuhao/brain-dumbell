import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The rules for using Brain Dumbell and a Brain Dumbell account.",
};

// Update EFFECTIVE_DATE whenever the terms change.
const EFFECTIVE_DATE = "22 December 2026";
// Keep in step with the address on the privacy page (app/privacy/page.tsx).
const CONTACT_EMAIL = "privacy@braindumbbell.com";

const link = "text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function List({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5 leading-7 marker:text-muted">{children}</ul>;
}

function PrivacyLink() {
  return (
    <Link href="/privacy" className={link}>
      privacy and data agreement
    </Link>
  );
}

export default function TermsPage() {
  return (
    <article className="flex max-w-2xl flex-col gap-10">
      <header className="flex flex-col gap-4 pt-6">
        <p className="text-sm font-medium uppercase tracking-widest text-accent">Legal</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Terms of service</h1>
        <p className="text-sm text-muted">Effective {EFFECTIVE_DATE}</p>
        <p className="text-lg leading-8 text-muted">
          These terms are the rules for using Brain Dumbell. By using the site or creating an
          account, you agree to them and to our <PrivacyLink />, which explains what data we
          collect and why. If you don&apos;t agree, please don&apos;t use the site.
        </p>
      </header>

      <Section title="1. The service">
        <List>
          <li>
            Brain Dumbell is a free collection of short exercises that run in your browser. You
            can use them without an account. An account saves your settings and best scores and
            syncs them across your devices.
          </li>
          <li>
            We may add, change or remove exercises and features, or pause or stop the service, at
            any time. Before closing the service for good, we&apos;ll try to give account holders
            notice so they can download their data.
          </li>
        </List>
      </Section>

      <Section title="2. Not medical advice">
        <List>
          <li>
            The exercises are for practice and fun. They aren&apos;t designed to diagnose, treat or
            prevent any condition, and your scores aren&apos;t a medical or psychological
            assessment. Our{" "}
            <Link href="/about" className={link}>
              About page
            </Link>{" "}
            summarises what research says about brain training. If you&apos;re worried about your
            memory or thinking, talk to a health professional.
          </li>
          <li>
            Some exercises use fast-moving or flashing visuals. If you have photosensitive
            epilepsy, take care, and stop if you feel unwell.
          </li>
        </List>
      </Section>

      <Section title="3. Your account">
        <List>
          <li>
            You must be at least 13 to create an account. If you are under the age at which you
            can agree to these terms yourself where you live, ask a parent or guardian first.
          </li>
          <li>
            Use an email address you can access, and keep your password private. You&apos;re
            responsible for what happens under your account, so tell us straight away if you think
            someone else has used it.
          </li>
          <li>Accounts are for one person. Don&apos;t share, sell or transfer yours.</li>
          <li>
            If you sign in with another service, such as Google, that service&apos;s own terms
            also apply to your account there.
          </li>
        </List>
      </Section>

      <Section title="4. Fair play">
        <p className="leading-7">When you use Brain Dumbell, please don&apos;t:</p>
        <List>
          <li>use bots, scripts or other automated tools to play, sign up or access the site;</li>
          <li>
            submit scores you didn&apos;t earn, for example by changing the app, its saved data or
            the requests it sends to our servers;
          </li>
          <li>
            try to break, overload or get around the site&apos;s security or limits, or get into
            other people&apos;s accounts or data;
          </li>
          <li>use a name that is offensive or misleading, or that pretends to be someone else;</li>
          <li>use the site for anything illegal.</li>
        </List>
      </Section>

      <Section title="5. Your data">
        <List>
          <li>
            Your settings and scores are yours. You allow us to store, copy and process them only
            to run the service, as the <PrivacyLink /> describes. You can download or delete them
            at any time in{" "}
            <Link href="/account/settings" className={link}>
              Account settings
            </Link>
            .
          </li>
          <li>
            We work to keep your data safe, but the service is free and things can go wrong. If
            your scores matter to you, download a copy now and then.
          </li>
        </List>
      </Section>

      <Section title="6. Our content">
        <List>
          <li>
            The site and its exercises, design, text, graphics and code belong to us or to the
            people who licensed them to us. You may use them for your own personal,
            non-commercial training. Please don&apos;t copy, republish or sell them without our
            permission.
          </li>
          <li>
            Many exercises are based on well-known tasks from psychology research, such as the
            Stroop test. Those ideas belong to everyone. These terms only cover our versions of
            them.
          </li>
          <li>If you send us ideas or feedback, we may use them without owing you anything.</li>
        </List>
      </Section>

      <Section title="7. Ending your account">
        <List>
          <li>
            You can delete your account at any time in Account settings. This removes your account
            and the data saved to it.
          </li>
          <li>
            We may suspend or delete an account that breaks these terms or puts the site or other
            people at risk, or when the law requires it. Where it&apos;s reasonable, we&apos;ll
            tell you first and explain why.
          </li>
        </List>
      </Section>

      <Section title="8. No guarantees">
        <p className="leading-7">
          As far as the law allows, Brain Dumbell is provided &ldquo;as is&rdquo; and &ldquo;as
          available&rdquo;, without guarantees of any kind. We don&apos;t promise that it will
          always be available or free of errors, or that saved data will never be lost. Timings
          and scores depend on your device, screen and browser, so they may not be exact or
          comparable between devices.
        </p>
      </Section>

      <Section title="9. Limits on our liability">
        <List>
          <li>
            As far as the law allows, we aren&apos;t liable for indirect or consequential losses,
            or for lost data or scores.
          </li>
          <li>
            As far as the law allows, our total liability for anything to do with the service is
            limited to the amount you paid us for it in the 12 months before your claim. Brain
            Dumbell is free, so this is normally nothing.
          </li>
          <li>
            Nothing in these terms limits liability that the law doesn&apos;t allow to be limited,
            such as for fraud, or for death or personal injury caused by negligence. These terms
            don&apos;t take away any rights you have as a consumer under the law where you live.
          </li>
        </List>
      </Section>

      <Section title="10. Changes to these terms">
        <p className="leading-7">
          If we change these terms, we&apos;ll update the date at the top. We&apos;ll tell account
          holders about significant changes by email or on the site before they take effect.
          Continuing to use the site after that means you accept the new terms. If you don&apos;t,
          you can stop using the site and delete your account.
        </p>
      </Section>

      <Section title="11. General">
        <List>
          <li>
            These terms and the <PrivacyLink /> are the whole agreement between you and us about
            Brain Dumbell.
          </li>
          <li>If a court decides part of these terms can&apos;t be enforced, the rest still applies.</li>
          <li>
            If we don&apos;t enforce part of these terms straight away, we can still enforce it
            later.
          </li>
        </List>
      </Section>

      <Section title="12. Contact">
        <p className="leading-7">
          Questions about these terms? Email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className={link}>
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </Section>
    </article>
  );
}
