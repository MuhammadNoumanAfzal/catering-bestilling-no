import { useEffect, useRef, useState } from "react";
import { FiMoreHorizontal } from "react-icons/fi";
import { useTranslation } from "react-i18next";
import { getInvoiceStatusClasses } from "./invoiceUtils";

function translateInvoiceStatus(t, status) {
  const normalizedStatus = `${status ?? ""}`
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const keyMap = {
    accepted: "vendorPanel.dashboard.statuses.accepted",
    approved: "vendorPanel.dashboard.statuses.approved",
    cancelled: "vendorPanel.dashboard.statuses.cancelled",
    canceled: "vendorPanel.dashboard.statuses.canceled",
    completed: "vendorPanel.dashboard.statuses.completed",
    confirmed: "vendorPanel.dashboard.statuses.confirmed",
    delivered: "vendorPanel.dashboard.statuses.delivered",
    failed: "vendorPanel.dashboard.statuses.failed",
    overdue: "vendorPanel.dashboard.statuses.overdue",
    paid: "vendorPanel.dashboard.statuses.paid",
    pending: "vendorPanel.dashboard.statuses.pending",
    placed: "vendorPanel.dashboard.statuses.placed",
    "payment reported": "vendorPanel.dashboard.statuses.paymentReported",
    rejected: "vendorPanel.dashboard.statuses.rejected",
    reported: "vendorPanel.dashboard.statuses.reported",
    unpaid: "vendorPanel.dashboard.statuses.unpaid",
  };

  const key = keyMap[normalizedStatus];
  return key ? t(key, { defaultValue: status }) : status;
}

export default function InvoiceTable({ invoices, onOpenDetails }) {
  const { t } = useTranslation();
  const [openMenuKey, setOpenMenuKey] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpenMenuKey(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <div className="mt-4">
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-separate border-spacing-y-2">
          <thead>
            <tr className="type-subpara text-left uppercase tracking-[0.04em] text-[#7e776f]">
              <th className="px-3 py-2">{t("vendorPanel.invoices.table.invoice")}</th>
              <th className="px-3 py-2">{t("vendorPanel.invoices.table.vendor")}</th>
              <th className="px-3 py-2">{t("vendorPanel.invoices.table.event")}</th>
              <th className="px-3 py-2">{t("vendorPanel.invoices.table.issued")}</th>
              <th className="px-3 py-2">{t("vendorPanel.invoices.table.dueOn")}</th>
              <th className="px-3 py-2">{t("vendorPanel.invoices.table.amount")}</th>
              <th className="px-3 py-2">{t("vendorPanel.invoices.table.status")}</th>
              <th className="px-3 py-2 text-center">{t("vendorPanel.invoices.table.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice, index) => (
              <tr
                key={`${invoice.id}-${invoice.invoiceNumber}-${index}`}
                className="rounded-2xl bg-[#fcfbf9] text-sm text-[#232323] shadow-[0_2px_8px_rgba(20,20,20,0.03)]"
              >
                <td className="rounded-l-2xl px-3 py-3 font-semibold">
                  {invoice.invoiceNumberShort}
                </td>
                <td className="px-3 py-3">{invoice.vendor}</td>
                <td className="px-3 py-3">{invoice.event}</td>
                <td className="px-3 py-3">{invoice.issuedOn}</td>
                <td className="px-3 py-3">{invoice.dueOn}</td>
                <td className="px-3 py-3 font-semibold">{invoice.amount}</td>
                <td className="px-3 py-3">
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getInvoiceStatusClasses(invoice.status)}`}
                  >
                    {translateInvoiceStatus(t, invoice.status)}
                  </span>
                </td>
                <td className="rounded-r-2xl px-3 py-3">
                  <div
                    className="relative flex justify-center"
                    ref={
                      openMenuKey === `${invoice.id}-${index}` ? menuRef : null
                    }
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuKey((current) =>
                          current === `${invoice.id}-${index}`
                            ? null
                            : `${invoice.id}-${index}`,
                        )
                      }
                      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#e5ddd5] bg-white text-[#5f5750] transition hover:border-[#cf6e38] hover:text-[#cf6e38]"
                      aria-label={t("vendorPanel.invoices.table.openActions", { invoice: invoice.invoiceNumberShort })}
                    >
                      <FiMoreHorizontal className="text-[16px]" />
                    </button>

                    {openMenuKey === `${invoice.id}-${index}` ? (
                      <div className="absolute right-0 top-11 z-10 min-w-[120px] rounded-[14px] border border-[#e8dfd7] bg-white p-2 shadow-[0_14px_30px_rgba(24,24,24,0.10)]">
                        <button
                          type="button"
                          onClick={() => {
                            onOpenDetails(invoice);
                            setOpenMenuKey(null);
                          }}
                          className="w-full cursor-pointer rounded-[10px] px-3 py-2 text-left text-sm font-medium text-[#2a2a2a] transition hover:bg-[#f8f4ef]"
                        >
                          {t("vendorPanel.invoices.table.details")}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 md:hidden">
        {invoices.map((invoice, index) => (
          <article
            key={`${invoice.id}-${invoice.invoiceNumber}-mobile-${index}`}
            className="rounded-[20px] border border-[#e8dfd7] bg-[#fcfbf9] p-4 shadow-[0_8px_20px_rgba(20,20,20,0.04)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9a8f84]">
                  {t("vendorPanel.invoices.table.invoice")}
                </p>
                <p className="mt-1 text-base font-semibold text-[#232323]">
                  {invoice.invoiceNumberShort}
                </p>
                <p className="mt-1 text-sm text-[#6b635c]">{invoice.vendor}</p>
              </div>

              <button
                type="button"
                onClick={() => onOpenDetails(invoice)}
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#e5ddd5] bg-white text-[#5f5750] transition hover:border-[#cf6e38] hover:text-[#cf6e38]"
                aria-label={t("vendorPanel.invoices.table.openActions", { invoice: invoice.invoiceNumberShort })}
              >
                <FiMoreHorizontal className="text-[16px]" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-[16px] bg-white px-3 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#998d82]">
                  {t("vendorPanel.invoices.table.event")}
                </p>
                <p className="mt-1 text-sm font-medium text-[#242424]">
                  {invoice.event}
                </p>
              </div>
              <div className="rounded-[16px] bg-white px-3 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#998d82]">
                  {t("vendorPanel.invoices.table.issued")}
                </p>
                <p className="mt-1 text-sm font-medium text-[#242424]">
                  {invoice.issuedOn}
                </p>
              </div>
              <div className="rounded-[16px] bg-white px-3 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#998d82]">
                  {t("vendorPanel.invoices.table.dueOn")}
                </p>
                <p className="mt-1 text-sm font-medium text-[#242424]">
                  {invoice.dueOn}
                </p>
              </div>
              <div className="rounded-[16px] bg-white px-3 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#998d82]">
                  {t("vendorPanel.invoices.table.amount")}
                </p>
                <p className="mt-1 text-sm font-semibold text-[#242424]">
                  {invoice.amount}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getInvoiceStatusClasses(invoice.status)}`}
              >
                {translateInvoiceStatus(t, invoice.status)}
              </span>

              <button
                type="button"
                onClick={() => onOpenDetails(invoice)}
                className="text-sm font-semibold text-[#cf6e38]"
              >
                {t("vendorPanel.invoices.table.viewDetails")}
              </button>
            </div>
          </article>
        ))}
      </div>

      {invoices.length === 0 ? (
        <div className="rounded-[24px] border border-dashed border-[#e2d6cb] bg-[linear-gradient(180deg,#fffdfa_0%,#fff7f2_100%)] px-4 py-12 text-center">
          <div className="mx-auto max-w-[280px]">
            <p className="text-[15px] font-semibold text-[#3e342d]">
              {t("vendorPanel.invoices.table.emptyTitle")}
            </p>
            <p className="mt-2 text-sm leading-6 text-[#7b6f66]">
              {t("vendorPanel.invoices.table.emptyDescription")}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
