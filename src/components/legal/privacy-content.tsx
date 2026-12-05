"use client";

import { LegalPage, LegalSection } from "@/components/layout/legal-page";
import { contactText, operatorName } from "@/lib/legal";

import { tr } from "@/lib/i18n/tr";
export function PrivacyContent() {
  return (
    <LegalPage title={tr("about-app.14")}>
      <LegalSection title={tr("page.9")}>
        <p>{tr("page.10", { OPERATOR_NAME: operatorName(), CONTACT_TEXT: contactText() })}</p>
        <p>{tr("page.11")}</p>
      </LegalSection>

      <LegalSection title={tr("page.12")}>
        <ul>
          <li><strong>{tr("page.14")}</strong> {tr("page.13")}</li>
          <li><strong>{tr("page.16")}</strong> {tr("page.15")}</li>
          <li><strong>{tr("page.18")}</strong> {tr("page.17")}</li>
          <li><strong>{tr("page.20")}</strong> {tr("page.19")}</li>
          <li><strong>{tr("page.22")}</strong> {tr("page.21")}</li>
        </ul>
        <p>{tr("page.23")} <strong>{tr("page.25")}</strong> {tr("page.24")}</p>
      </LegalSection>

      <LegalSection title={tr("page.26")}>
        <ul>
          <li>{tr("page.27")}</li>
          <li>{tr("page.28")}</li>
          <li>{tr("page.29")}</li>
          <li>{tr("page.30")}</li>
        </ul>
        <p>{tr("page.31")}</p>
      </LegalSection>

      <LegalSection title={tr("page.32")}>
        <ul>
          <li><strong>{tr("invite-view.19")}</strong> {tr("page.33")}</li>
          <li><strong>{tr("page.23")}</strong> {tr("page.34")}</li>
          <li><strong>{tr("page.36")}</strong> {tr("page.35")}</li>
        </ul>
      </LegalSection>

      <LegalSection title={tr("page.37")}>
        <p>{tr("page.38")}</p>
        <ul>
          <li><strong>Supabase</strong> {tr("page.39")}</li>
          <li><strong>Vercel</strong> {tr("page.40")}</li>
          <li><strong>Google Firebase Cloud Messaging</strong> {tr("page.41")}</li>
          <li><strong>{tr("page.43")}</strong> {tr("page.42")}</li>
        </ul>
        <p>{tr("page.44")}</p>
      </LegalSection>

      <LegalSection title={tr("page.45")}>
        <p>{tr("page.46")}</p>
        <ul>
          <li><strong>{tr("page.48")}</strong> {tr("page.47")}</li>
          <li><strong>{tr("page.50")}</strong> {tr("page.49")}</li>
          <li><strong>{tr("page.52")}</strong> {tr("page.51")}</li>
        </ul>
        <p>{tr("page.53")}</p>
      </LegalSection>

      <LegalSection title={tr("page.54")}>
        <p>{tr("page.55")}</p>
      </LegalSection>

      <LegalSection title={tr("page.56")}>
        <ul>
          <li><strong>{tr("page.58")}</strong> {tr("page.57")}</li>
          <li><strong>{tr("page.60")}</strong> {tr("page.59")}</li>
          <li><strong>{tr("page.62")}</strong> {tr("page.61")}</li>
          <li><strong>{tr("page.64")}</strong> {tr("page.63", { CONTACT_TEXT: contactText() })}</li>
          <li><strong>{tr("page.66")}</strong> {tr("page.65")}</li>
        </ul>
      </LegalSection>

      <LegalSection title={tr("page.67")}>
        <p>{tr("page.68")}</p>
      </LegalSection>

      <LegalSection title={tr("page.69")}>
        <p>{tr("page.70")}</p>
      </LegalSection>
    </LegalPage>
  );
}
