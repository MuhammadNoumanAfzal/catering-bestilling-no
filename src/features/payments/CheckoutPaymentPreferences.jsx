import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiCheck,
  FiChevronDown,
  FiClock,
  FiCreditCard,
  FiFileText,
  FiInfo,
  FiLock,
  FiShield,
  FiSmartphone,
} from "react-icons/fi";
import { graphqlRequest } from "../../lib/api/graphqlClient";
import { buildCheckoutPreviewPayload } from "../checkOut/api/checkoutMappers";
import {
  paymentCapabilities,
  CHECKOUT_PAYMENT_OPTIONS,
} from "./paymentLifecycle.js";
import { dateTime } from "../offers/offerFormat.js";

export default function CheckoutPaymentPreferences({
  carts,
  checkoutType,
  formState,
  updateField,
}) {
  const { i18n } = useTranslation();
  const text = (en, no) => (/^(no|nb|nn)/i.test(i18n.language) ? no : en);

  const [result, setResult] = useState({
    enabled: false,
    rows: [],
    error: false,
  });
  const [termsOpen, setTermsOpen] = useState(false);

  const inputs = carts.map((cart) => {
    try {
      return buildCheckoutPreviewPayload({ cart, checkoutType, formState });
    } catch {
      return null;
    }
  });
  const signature = JSON.stringify(inputs);

  useEffect(() => {
    let active = true;
    paymentCapabilities(graphqlRequest)
      .then(async (capabilities) => {
        if (!capabilities.options) {
          if (active) setResult({ enabled: false, rows: [], error: false });
          return;
        }
        const parsed = JSON.parse(signature);
        if (
          parsed.some(
            (row) =>
              !row?.eventDate || !row?.eventTime || !row?.deliveryPostalCode
          )
        ) {
          if (active) setResult({ enabled: true, rows: [], error: true });
          return;
        }
        const rows = await Promise.all(
          parsed.map(async (input) => {
            const data = await graphqlRequest({
              query: CHECKOUT_PAYMENT_OPTIONS,
              variables: { input },
            });
            if (!data?.checkoutPaymentOptions?.policyVersion) {
              throw new Error("Unavailable");
            }
            return {
              vendorId: input.vendorId,
              ...data.checkoutPaymentOptions,
            };
          })
        );
        if (active) setResult({ enabled: true, rows, error: false, signature });
      })
      .catch(() => {
        if (active) setResult({ enabled: true, rows: [], error: true });
      });
    return () => {
      active = false;
    };
  }, [signature]);

  const rows = result.signature === signature ? result.rows : [];
  const methods = [
    "CARD",
    "VIPPS",
    ...(checkoutType === "corporate" ? ["INVOICE"] : []),
  ].filter(
    (method) =>
      rows.length > 0 &&
      rows.every((row) => row.supportedMethods?.includes(method))
  );
  const versions = Object.fromEntries(
    rows.map((row) => [row.vendorId, row.policyVersion])
  );

  function choose(method) {
    updateField("paymentChoice", method);
    updateField("keepCard", false);
    updateField("paymentPolicyVersions", versions);
  }

  const methodMeta = {
    CARD: {
      icon: FiCreditCard,
      label: text("Card", "Kort"),
      description: text("Visa, Mastercard & debit", "Visa, Mastercard og debet"),
      badge: text("Instant", "Umiddelbar"),
    },
    VIPPS: {
      icon: FiSmartphone,
      label: "Vipps",
      description: text("Fast mobile checkout", "Rask betaling på mobil"),
      badge: text("Popular", "Populær"),
    },
    INVOICE: {
      icon: FiFileText,
      label: text("Invoice", "Faktura"),
      description: text("For verified businesses", "For bedrifter"),
      badge: text("B2B", "Bedrift"),
    },
  };

  const termsItems = [
    {
      title: text("Card reservations", "Kortreservasjon"),
      body: text(
        "Card hold: five days before delivery when the vendor notice limit is three days or less; seven days before delivery when the limit is longer. Orders placed after the hold date require authorization at checkout.",
        "Kortreservasjon: fem dager før levering når leverandørens frist er tre dager eller mindre, ellers sju dager før levering. Bestillinger etter reservasjonsdatoen krever godkjenning i kassen."
      ),
    },
    {
      title: text(
        "Vipps and payment reminders",
        "Vipps og betalingspåminnelser"
      ),
      body: text(
        "For Vipps, a payment link is emailed on the reservation day. Late orders require approval at checkout. If a card reservation fails, you receive a payment link and reminder. Unpaid orders may be cancelled at the 72-hour deadline; orders with confirmed held funds are protected from this automatic cancellation.",
        "For Vipps sendes en betalingslenke på e-post på reservasjonsdagen. Sene bestillinger krever godkjenning i kassen. Ved mislykket kortreservasjon får du betalingslenke og påminnelse. Ubetalte bestillinger kan avbestilles ved 72-timersfristen; bestillinger med bekreftet reservasjon er beskyttet mot denne automatiske avbestillingen."
      ),
    },
    {
      title: text("Payment after delivery", "Betaling etter levering"),
      body: text(
        "Payment is due for capture 24 hours after confirmed delivery. A complaint within that period pauses capture for an admin decision. Company invoice requires provider approval and has no card hold.",
        "Betaling skal belastes 24 timer etter bekreftet levering. En klage innen fristen stanser belastningen frem til en administrator avgjør saken. Bedriftsfaktura krever leverandørgodkjenning og har ingen kortreservasjon."
      ),
    },
    {
      title: text("Cancellation and refunds", "Avbestilling og refusjon"),
      body: text(
        "Cancellation more than 72 hours before delivery: no charge. From 72 to 24 hours: 50%. Less than 24 hours: 100%. Refunds return through the original payment method.",
        "Avbestilling mer enn 72 timer før levering: ingen kostnad. Fra 72 til 24 timer: 50 %. Under 24 timer: 100 %. Refusjon skjer gjennom opprinnelig betalingsmåte."
      ),
    },
  ];

  return (
    <section
      id="checkout-payment-preferences"
      className="relative overflow-hidden rounded-[22px] border border-[#ebd9cc] bg-white text-[#231914] shadow-[0_12px_34px_rgba(64,36,18,0.06)]"
    >
      {/* Top subtle terracotta accent bar */}
      <div className="h-1 w-full bg-gradient-to-r from-[#cf6e38] via-[#e28048] to-[#f4b183]" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f2e7de] bg-gradient-to-r from-[#fffaf6] via-[#fffdfb] to-white px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br from-[#cf6e38] to-[#e0793e] text-white shadow-[0_6px_16px_rgba(207,110,56,0.28)]">
            <FiCreditCard size={20} />
          </span>
          <div>
            <h3 className="text-[17px] font-extrabold tracking-[-0.02em] text-[#1e1510]">
              {text("Payment method", "Betalingsmåte")}
            </h3>
            <p className="mt-0.5 text-[13px] text-[#78685d]">
              {text(
                "Choose how you would like to pay.",
                "Velg hvordan du vil betale."
              )}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6e6da] bg-[#f3faf5] px-3 py-1.5 text-[11px] font-bold text-[#2b6f44]">
          <FiLock size={12} />
          <span>{text("Secure checkout", "Sikker betaling")}</span>
        </span>
      </div>

      {/* Body */}
      <div className="space-y-4 p-5 sm:p-6">
        {result.enabled ? (
          result.error || !rows.length ? (
            <div
              role="status"
              className="flex items-start gap-3 rounded-[14px] border border-[#f0d8c4] bg-[#fff8f2] px-4 py-3.5 text-[13px] font-medium text-[#8a4c25]"
            >
              <FiInfo size={17} className="mt-0.5 shrink-0 text-[#cf6e38]" />
              <p>
                {text(
                  "Complete your delivery details to check available payment methods.",
                  "Fyll ut leveringsdetaljene for å se tilgjengelige betalingsmåter."
                )}
              </p>
            </div>
          ) : (
            <>
              <fieldset>
                <legend className="mb-3 text-[12px] font-bold uppercase tracking-[0.08em] text-[#8a786b]">
                  {text("Select a payment method", "Velg betalingsmåte")}
                </legend>

                {methods.length ? (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {methods.map((method, index) => {
                      const selected = formState.paymentChoice === method;
                      const meta = methodMeta[method] || methodMeta.CARD;
                      const Icon = meta.icon;

                      return (
                        <label
                          key={method}
                          className={`group relative flex cursor-pointer flex-col justify-between gap-3 rounded-[16px] border-2 p-4 transition-all duration-200 focus-within:ring-2 focus-within:ring-[#cf6e38]/40 ${
                            selected
                              ? "border-[#cf6e38] bg-gradient-to-b from-[#fff7f1] to-white shadow-[0_10px_24px_rgba(207,110,56,0.14)]"
                              : "border-[#ece1d8] bg-white hover:-translate-y-0.5 hover:border-[#dfb293] hover:bg-[#fffcfa] hover:shadow-[0_6px_18px_rgba(64,36,18,0.06)]"
                          }`}
                        >
                          <input
                            id={
                              index === 0
                                ? "checkout-payment-method"
                                : undefined
                            }
                            className="sr-only"
                            type="radio"
                            name="checkout-payment-method"
                            value={method}
                            checked={selected}
                            onChange={() => choose(method)}
                          />

                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`flex h-10 w-10 items-center justify-center rounded-[12px] transition-colors ${
                                selected
                                  ? "bg-[#cf6e38] text-white shadow-sm"
                                  : "bg-[#f8f3ee] text-[#7c695c] group-hover:bg-[#ffefe4] group-hover:text-[#cf6e38]"
                              }`}
                            >
                              <Icon size={19} />
                            </span>

                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                  selected
                                    ? "bg-[#ffeadc] text-[#b45020]"
                                    : "bg-[#f5f0eb] text-[#7c6c61]"
                                }`}
                              >
                                {meta.badge}
                              </span>
                              <span
                                aria-hidden="true"
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                  selected
                                    ? "border-[#cf6e38] bg-[#cf6e38] text-white"
                                    : "border-[#d8c9bd] bg-white"
                                }`}
                              >
                                {selected && <FiCheck size={12} strokeWidth={3} />}
                              </span>
                            </div>
                          </div>

                          <div>
                            <span className="block text-[15px] font-extrabold text-[#1e1510]">
                              {meta.label}
                            </span>
                            <span className="mt-0.5 block text-[12px] leading-snug text-[#7c6c61]">
                              {meta.description}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    role="status"
                    className="rounded-[14px] border border-[#f0d8c4] bg-[#fff7ef] p-3.5 text-[13px] font-medium text-[#82543b]"
                  >
                    {text(
                      "No payment method is available for this order.",
                      "Ingen betalingsmåter er tilgjengelige for denne bestillingen."
                    )}
                  </div>
                )}
              </fieldset>

              {/* Card-specific options & Dintero info */}
              <AnimatePresence initial={false}>
                {formState.paymentChoice === "CARD" && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22 }}
                    className="space-y-3 rounded-[14px] border border-[#eee2d8] bg-[#fcf9f6] p-4"
                  >
                    {rows.every((row) => row.canKeepCard === true) && (
                      <label className="flex cursor-pointer items-start gap-2.5 text-[13px] font-semibold text-[#2e231c]">
                        <input
                          type="checkbox"
                          checked={formState.keepCard === true}
                          onChange={(event) => {
                            updateField("keepCard", event.target.checked);
                            updateField("paymentPolicyVersions", versions);
                          }}
                          className="mt-0.5 h-4 w-4 cursor-pointer rounded accent-[#cf6e38]"
                        />
                        <span>
                          {text(
                            "Keep my card for future orders (optional).",
                            "Behold kortet mitt for fremtidige bestillinger (valgfritt)."
                          )}
                        </span>
                      </label>
                    )}

                    <div className="flex items-start gap-2.5 text-[12px] leading-relaxed text-[#6f6156]">
                      <FiLock
                        size={14}
                        className="mt-0.5 shrink-0 text-[#cf6e38]"
                      />
                      <p>
                        {text(
                          "Card details are entered securely with Dintero. Your card details are handled by Dintero. Choose whether to keep your card for future orders.",
                          "Kortopplysninger registreres sikkert hos Dintero. Kun en leverandørtoken, korttype og de fire siste sifrene kan beholdes for denne ordren. Uten ditt valg om å beholde kortet slettes ordretoken etter betaling eller avbestilling."
                        )}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Vendor Authorization / Schedule Notice */}
              {rows.map((row) => (
                <div
                  key={row.vendorId}
                  className="flex items-start gap-3 rounded-[14px] border border-[#f0dccb] bg-[#fff7f0] px-4 py-3.5 text-[13px] text-[#5c3d29]"
                >
                  <FiClock
                    size={16}
                    className="mt-0.5 shrink-0 text-[#cf6e38]"
                  />
                  <div className="space-y-1 leading-relaxed">
                    <p className="font-medium">
                      {formState.paymentChoice === "INVOICE"
                        ? text(
                            "No card hold applies to approved invoice payments.",
                            "Ingen kortreservasjon gjelder for godkjent fakturabetaling."
                          )
                        : row.authorizationRequiredNow
                        ? text(
                            "Payment authorization is required at checkout.",
                            "Betalingsgodkjenning kreves i kassen."
                          )
                        : row.authorizationScheduledAt
                        ? (formState.paymentChoice === "CARD"
                            ? text(
                                "Your card is set up at checkout. Scheduled reservation: ",
                                "Kortet registreres i kassen. Planlagt reservasjon: "
                              )
                            : text(
                                "Scheduled reservation: ",
                                "Planlagt reservasjon: "
                              )) + dateTime(row.authorizationScheduledAt, text)
                        : row.unavailableReason}
                    </p>
                    {formState.paymentChoice === "INVOICE" && (
                      <p className="text-[12px] text-[#7d5a42]">
                        {row.invoiceApprovalValidityMessage ||
                          text(
                            "Invoice is subject to provider approval. If declined, choose card or Vipps.",
                            "Faktura krever godkjenning fra leverandøren. Ved avslag velger du kort eller Vipps."
                          )}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </>
          )
        ) : (
          <div className="flex items-center gap-3 rounded-[14px] border border-[#eee2d8] bg-[#fcf9f6] px-4 py-3.5 text-[13px] font-medium text-[#5f5147]">
            <FiLock size={15} className="shrink-0 text-[#cf6e38]" />
            <p>
              {text(
                "Available payment methods are shown in secure Dintero checkout.",
                "Tilgjengelige betalingsmåter vises i Dinteros sikre kasse."
              )}
            </p>
          </div>
        )}

        {/* Animated Payment & Cancellation Terms Accordion */}
        <div className="overflow-hidden rounded-[16px] border border-[#ebe0d7] bg-[#fcfaf8]">
          <button
            type="button"
            onClick={() => setTermsOpen((prev) => !prev)}
            aria-expanded={termsOpen}
            className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left text-[13px] font-bold text-[#2b211b] transition hover:bg-[#fff7f0]"
          >
            <span className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#fff0e5] text-[#cf6e38]">
                <FiShield size={14} />
              </span>
              <span>
                {text(
                  "Payment and cancellation terms",
                  "Betalings- og avbestillingsvilkår"
                )}
              </span>
            </span>
            <FiChevronDown
              size={17}
              className={`shrink-0 text-[#8b7a6c] transition-transform duration-250 ${
                termsOpen ? "rotate-180 text-[#cf6e38]" : ""
              }`}
            />
          </button>

          <AnimatePresence initial={false}>
            {termsOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="grid gap-3 border-t border-[#ebe0d7] bg-white p-4 sm:grid-cols-2">
                  {termsItems.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-[12px] border border-[#f2e8e0] bg-[#fffdfb] p-3.5"
                    >
                      <h4 className="text-[12px] font-extrabold text-[#1e1510]">
                        {item.title}
                      </h4>
                      <p className="mt-1.5 text-[12px] leading-relaxed text-[#6f6257]">
                        {item.body}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
