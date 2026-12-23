import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Privacy and data agreement",
  description: "What Brain Dumbell collects, why, who processes it, and how to download or delete it.",
};

// Update EFFECTIVE_DATE whenever the agreement changes.
const EFFECTIVE_DATE = "18 December 2026";
// TODO: replace with an inbox you actually read before deploying.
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

function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
      {children}
    </a>
  );
}

export default function PrivacyPage() {
  return (
    <article className="flex max-w-2xl flex-col gap-10">
      <header className="flex flex-col gap-4 pt-6">
        <p className="text-sm font-medium uppercase tracking-widest text-accent">Legal</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Privacy and data agreement</h1>
        <p className="text-sm text-muted">Effective {EFFECTIVE_DATE}</p>
        <p className="text-lg leading-8 text-muted">
          This agreement explains what Brain Dumbell collects, why, who handles it, and what you
          can do about it. By creating an account, you agree to it. If you don&apos;t, you can still
          use every exercise without an account.
        </p>
      </header>

      <Section title="1. If you don't have an account">
        <List>
          <li>
            Your exercise settings, favourite games and best scores are saved only in your
            browser&apos;s local storage. They never leave your device, and clearing your
            browser&apos;s site data removes them.
          </li>
          <li>
            We use Google Analytics, Vercel Web Analytics and Vercel Speed Insights to see which
            pages are used and how quickly they load. These receive information such as the pages
            you visit, the site that referred you, your browser and device type, an approximate
            location worked out from your IP address, and page-load timings.
          </li>
          <li>
            Google Analytics sets cookies to tell repeat visits apart. The Vercel tools don&apos;t
            use cookies. You can block all three with a content blocker or Google&apos;s{" "}
            <External href="https://tools.google.com/dlpage/gaoptout">opt-out add-on</External>,
            and the site still works.
          </li>
        </List>
      </Section>

      <Section title="2. What we collect when you create an account">
        <List>
          <li>
            <strong>Name and email address</strong>, to identify your account, sign you in and send
            you account emails.
          </li>
          <li>
            <strong>Password</strong>, if you set one, stored only as a one-way hash. We can&apos;t
            read it.
          </li>
          <li>
            <strong>Google sign-in</strong>, if you use it: Google gives us your name, email
            address, profile picture address and Google account ID. We don&apos;t keep the access
            tokens Google issues, and we never see your Google password.
          </li>
          <li>
            <strong>Whether your email is verified.</strong>
          </li>
          <li>
            <strong>Your training data</strong>: your settings for each exercise, the games you
            mark as favourites, your best score for each setup, and when each was last changed.
            We don&apos;t keep a record of every round you play.
          </li>
          <li>
            <strong>Sign-in sessions</strong>: for each device you sign in on, the IP address,
            browser (user agent) and when the session expires.
          </li>
          <li>
            <strong>Security records</strong>: short-lived counters keyed by IP address that limit
            repeated attempts, and one-time codes inside the links we email you.
          </li>
        </List>
      </Section>

      <Section title="3. How we use it">
        <List>
          <li>To run your account: sign you in, keep you signed in and sync your data between devices.</li>
          <li>
            To send account emails, such as verifying your address and resetting your password. We
            don&apos;t send newsletters or marketing.
          </li>
          <li>To keep the service secure, for example by limiting repeated sign-in attempts.</li>
          <li>To understand, in aggregate, how the site is used, so we can improve it.</li>
        </List>
        <p className="leading-7">
          We don&apos;t sell your personal data, use it to show you ads, or show it to other users.
        </p>
      </Section>

      <Section title="4. Who processes it">
        <p className="leading-7">
          These services handle data on our behalf, under their own terms and privacy policies:
        </p>
        <List>
          <li>
            <External href="https://vercel.com/legal/privacy-policy">Vercel</External>, which
            hosts the site and runs Web Analytics and Speed Insights.
          </li>
          <li>
            <External href="https://neon.com/privacy-policy">Neon</External>, the database that
            stores account and training data.
          </li>
          <li>
            <External href="https://resend.com/legal/privacy-policy">Resend</External>, which
            sends account emails.
          </li>
          <li>
            <External href="https://policies.google.com/privacy">Google</External>, which runs
            Google Analytics and, if you use it, Google Sign-in.
          </li>
        </List>
        <p className="leading-7">
          Your data may be stored or processed in countries other than your own, including the
          United States. We may also disclose it when the law requires us to.
        </p>
      </Section>

      <Section title="5. Cookies and local storage">
        <List>
          <li>
            <strong>Session cookie</strong> (essential): keeps you signed in. It&apos;s removed when
            you sign out or the session expires.
          </li>
          <li>
            <strong>Local storage</strong>: your settings, favourite games, best scores and sync
            progress. When you sign out, the copy on that device is removed; your account keeps
            its copy.
          </li>
          <li>
            <strong>Google Analytics cookies</strong>: used for analytics, as described above.
          </li>
        </List>
      </Section>

      <Section title="6. How long we keep it">
        <List>
          <li>Account and training data: until you delete your account.</li>
          <li>Sign-in sessions: until you sign out, or about a week after you last used them.</li>
          <li>Security records and email-link codes: minutes to hours, until they expire.</li>
          <li>
            Deleted data can remain in our database provider&apos;s backups for a short time before
            it&apos;s overwritten.
          </li>
          <li>Analytics data: kept by those providers under their own retention settings.</li>
        </List>
      </Section>

      <Section title="7. Your choices">
        <List>
          <li>
            <strong>Download</strong> a copy of your settings and best scores from{" "}
            <Link href="/account/settings" className={link}>
              Account settings
            </Link>
            .
          </li>
          <li>
            <strong>Correct</strong> your name in Account settings. To change your email, contact
            us.
          </li>
          <li>
            <strong>Delete</strong> your account in Account settings. This immediately removes your
            account, sessions and training data.
          </li>
          <li>
            <strong>Use the site without an account</strong>, keeping everything on your device.
          </li>
        </List>
        <p className="leading-7">
          Depending on where you live, you may have further rights, such as to access or object to
          how your data is used, or to complain to a data protection authority. Contact us to use
          them.
        </p>
      </Section>

      <Section title="8. Security">
        <p className="leading-7">
          Data is sent over HTTPS, and passwords are stored only as hashes. No system is perfectly
          secure, so please use a password you don&apos;t use anywhere else.
        </p>
      </Section>

      <Section title="9. Children">
        <p className="leading-7">
          Accounts are not meant for children under 13. If you are under the age at which you can
          agree to this yourself where you live, ask a parent or guardian first. If we learn that a
          child under 13 has an account, we&apos;ll delete it.
        </p>
      </Section>

      <Section title="10. Changes to this agreement">
        <p className="leading-7">
          If we change this agreement, we&apos;ll update the date at the top. We&apos;ll tell
          account holders about significant changes by email or on the site before they take
          effect. Continuing to use your account after that means you accept the new version.
        </p>
      </Section>

      <Section title="11. Contact">
        <p className="leading-7">
          Questions, or want to use your rights? Email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className={link}>
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </Section>
    </article>
  );
}
