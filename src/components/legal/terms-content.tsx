"use client";

import { LegalPage, LegalSection } from "@/components/layout/legal-page";
import { contactText, operatorName } from "@/lib/legal";

import { tr } from "@/lib/i18n/tr";
export function TermsContent() {
  return (
    <LegalPage title={tr("page.71")}>
      <LegalSection title={tr("page.72")}>
        <p>{tr("page.73", { OPERATOR_NAME: operatorName() })}</p>
      </LegalSection>

      <LegalSection title={tr("page.74")}>
        <p>{tr("page.75")}</p>
      </LegalSection>

      <LegalSection title={tr("page.76")}>
        <ul>
          <li>{tr("page.77")}</li>
          <li>{tr("page.78")}</li>
          <li>{tr("page.79")}</li>
          <li>{tr("page.80")}</li>
        </ul>
      </LegalSection>

      <LegalSection title={tr("page.81")}>
        <p>{tr("page.82")}</p>
      </LegalSection>

      <LegalSection title={tr("page.83")}>
        <p>{tr("page.84")}</p>
      </LegalSection>

      <LegalSection title={tr("page.85")}>
        <p>{tr("page.86")}</p>
      </LegalSection>

      <LegalSection title={tr("page.87")}>
        <p>{tr("page.88")}</p>
      </LegalSection>

      <LegalSection title={tr("page.89")}>
        <p>{tr("page.90")} <a href="/privacy" className="text-accent-700 underline">{tr("page.91")}</a>.</p>
      </LegalSection>

      <LegalSection title={tr("page.92")}>
        <p>{tr("page.93")}</p>
      </LegalSection>

      <LegalSection title={tr("page.94")}>
        <p>{tr("page.95", { CONTACT_TEXT: contactText() })}</p>
      </LegalSection>
    </LegalPage>
  );
}
