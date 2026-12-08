"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Sparkles } from "@/components/chrome/Sparkles";
import { ContactMap } from "@/components/contact/ContactMap";
import contact from "@/content/contact.json";
import styles from "./contact.module.css";

const INTEREST_BY_VALUE = Object.fromEntries(
  contact.interests.map((i) => [i.value, i.label]),
) as Record<string, string>;

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [interest, setInterest] = useState(contact.interests[0]!.value);
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"idle" | "ok" | "err">("idle");
  const [statusHtml, setStatusHtml] = useState(contact.formNote);

  const interestLabel = useMemo(
    () => INTEREST_BY_VALUE[interest] ?? interest,
    [interest],
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus("idle");
    setStatusHtml("Sending your request…");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          company,
          interest: interestLabel,
          interestKey: interest,
          message: message || "(No additional message)",
          website: honeypot,
        }),
      });
      const json = (await res.json()) as { error?: string; ok?: boolean };
      if (!res.ok) {
        throw new Error(json.error ?? "Send failed");
      }
      setStatus("ok");
      setStatusHtml(
        `Thank you, ${name || "we"} — your demo request was sent. We will reply to ${email} shortly.`,
      );
      setName("");
      setEmail("");
      setCompany("");
      setInterest(contact.interests[0]!.value);
      setMessage("");
    } catch {
      const subject = `Demo request — ${company || name || "ExlAthena"}`;
      const body = [
        `Name: ${name}`,
        `Email: ${email}`,
        `Company: ${company}`,
        `Interest: ${interestLabel}`,
        "",
        message || "(No additional message)",
      ].join("\n");
      const href = `mailto:info@exlathena.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      setStatus("err");
      setStatusHtml(
        `We could not send your request automatically. Please <a href="${href}">click here to email it</a> or write to info@exlathena.com.`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.root}>
      <section className={styles.pageHero}>
        <Sparkles count={48} />
        <div className={styles.container}>
          <p className={styles.eyebrow}>{contact.hero.eyebrow}</p>
          <h1 className={styles.heroTitle}>{contact.hero.title}</h1>
          <p className={styles.heroLead}>{contact.hero.lead}</p>
        </div>
      </section>

      <section className={styles.section}>
        <div className={`${styles.container} ${styles.split}`}>
          <form
            className={styles.form}
            data-demo-form
            onSubmit={(e) => void onSubmit(e)}
          >
            <div className={styles.formRow}>
              <label className={styles.label}>
                Name
                <input
                  className={styles.control}
                  name="name"
                  required
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className={styles.label}>
                Work email
                <input
                  className={styles.control}
                  name="email"
                  type="email"
                  required
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            </div>
            <div className={styles.formRow}>
              <label className={styles.label}>
                Company
                <input
                  className={styles.control}
                  name="company"
                  required
                  placeholder="Company"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </label>
              <label className={styles.label}>
                Interest
                <select
                  className={styles.control}
                  name="interest"
                  value={interest}
                  onChange={(e) => setInterest(e.target.value)}
                >
                  {contact.interests.map((i) => (
                    <option key={i.value} value={i.value}>
                      {i.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className={styles.label}>
              Message
              <textarea
                className={styles.textarea}
                name="message"
                placeholder="ERP/MES context, plants, or the problem you want to solve first"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
            <input
              className={styles.hp}
              tabIndex={-1}
              autoComplete="off"
              name="website"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              aria-hidden="true"
            />
            <button className={styles.btn} type="submit" disabled={busy}>
              {busy ? "Sending…" : "Submit request"}
            </button>
            <p
              className={
                status === "ok"
                  ? styles.formNoteOk
                  : status === "err"
                    ? styles.formNoteErr
                    : styles.formNote
              }
              data-form-status
              dangerouslySetInnerHTML={{ __html: statusHtml }}
            />
          </form>

          <aside className={styles.panel}>
            <h3 className={styles.panelTitle}>Direct contact</h3>
            <p className={styles.panelLinks}>
              <a href={`mailto:${contact.direct.email}`}>
                {contact.direct.email}
              </a>
              <a
                href={contact.direct.linkedin}
                target="_blank"
                rel="noopener noreferrer"
              >
                LinkedIn
              </a>
              <Link href={contact.direct.login}>Log in</Link>
            </p>
            <p className={styles.phone}>
              Malaysia ·{" "}
              <a href={contact.direct.malaysiaTel}>
                {contact.direct.malaysiaPhone}
              </a>
            </p>
            <p className={styles.phoneTight}>
              India ·{" "}
              <a href={contact.direct.indiaTel}>{contact.direct.indiaPhone}</a>
            </p>

            <h3 className={styles.panelTitleSpaced}>Locations</h3>
            <ContactMap />
            <div className={styles.locList}>
              {contact.locations.map((loc) => {
                const lines = "lines" in loc ? loc.lines : undefined;
                const phone = "phone" in loc ? loc.phone : undefined;
                const tel = "tel" in loc ? loc.tel : undefined;
                const maps = "maps" in loc ? loc.maps : undefined;
                return (
                  <div key={loc.city} className={styles.locItem}>
                    <strong>{loc.city}</strong>
                    <span>{loc.country}</span>
                    {lines ? (
                      <p>
                        {lines.map((line) => (
                          <span key={line}>
                            {line}
                            <br />
                          </span>
                        ))}
                      </p>
                    ) : null}
                    {phone && tel ? (
                      <p>
                        <a href={tel}>{phone}</a>
                      </p>
                    ) : null}
                    {maps ? (
                      <a
                        className={styles.cardLink}
                        href={maps}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open in Maps →
                      </a>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <h3 className={styles.expectTitle}>What to expect</h3>
            <p className={styles.expectBody}>{contact.expect}</p>
          </aside>
        </div>
      </section>

      <section
        className={styles.sectionSoft}
        id="faq"
        itemScope
        itemType="https://schema.org/FAQPage"
      >
        <Sparkles count={30} light />
        <div className={styles.container}>
          <div className={styles.sectionHead}>
            <p className={styles.eyebrowMuted}>{contact.faq.eyebrow}</p>
            <h2 className={styles.sectionTitle}>{contact.faq.title}</h2>
          </div>
          <div className={styles.faqList}>
            {contact.faq.items.map((item, idx) => (
              <details
                key={item.q}
                className={styles.faqItem}
                open={idx === 0}
                itemScope
                itemProp="mainEntity"
                itemType="https://schema.org/Question"
              >
                <summary itemProp="name">{item.q}</summary>
                <div
                  itemScope
                  itemProp="acceptedAnswer"
                  itemType="https://schema.org/Answer"
                >
                  <p itemProp="text">{item.a}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
