import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { FiArrowLeft } from "react-icons/fi";
import { Link, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import DashboardLoadingState from "../components/DashboardLoadingState";
import { getInvoiceStatusClasses } from "../components/invoices/invoiceUtils";
import { clearSelectedInvoiceDetail, fetchInvoiceDetail } from "../invoicesSlice";
import { invoiceStatusLabel } from "../invoiceStatus.js";

function FormattedItemDescription({ text }) {
  const blocks = String(text || "")
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="mt-2.5 space-y-2.5">
      {blocks.map((block, idx) => {
        const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
        const firstLine = lines[0] || "";
        const isCourseHeader =
          lines.length > 1 &&
          firstLine.length <= 32 &&
          firstLine === firstLine.toUpperCase() &&
          /[A-ZÆØÅ]/.test(firstLine);

        if (isCourseHeader) {
          return (
            <div
              key={idx}
              className="rounded-[10px] border border-[#efe4db] bg-[#faf7f4] px-3 py-2"
            >
              <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#cf6e38]">
                {firstLine}
              </p>
              <p className="mt-0.5 whitespace-pre-line break-words text-[13px] leading-5 text-[#1f1711]">
                {lines.slice(1).join("\n")}
              </p>
            </div>
          );
        }

        return (
          <p
            key={idx}
            className="whitespace-pre-line break-words text-[13px] leading-6 text-[#3d322b]"
          >
            {block}
          </p>
        );
      })}
    </div>
  );
}

export default function VendorInvoiceDetailsPage() {
  const { t, i18n } = useTranslation();
  const { invoiceId } = useParams();
  const id = invoiceId ? decodeURIComponent(invoiceId) : "";
  const dispatch = useDispatch();
  const { selectedInvoiceDetail: invoice, selectedInvoiceDetailStatus: status } =
    useSelector((state) => state.invoices);
  const label = (key) => t(`clientInvoice.${key}`);

  useEffect(() => {
    if (id) dispatch(fetchInvoiceDetail(id));
    return () => { dispatch(clearSelectedInvoiceDetail()); };
  }, [id, dispatch]);

  if (status === "loading") {
    return <DashboardLoadingState title={label("loading")} description="" rows={4} columns={4} />;
  }
  if (status === "failed" || (invoice && !invoice.canViewInvoice)) {
    return (
      <section className="py-8 text-center">
        <h2 className="text-lg font-semibold">{label("loadError")}</h2>
        <button type="button" onClick={() => dispatch(fetchInvoiceDetail(id))}
          className="mt-4 rounded-[8px] bg-[#cf6e38] px-4 py-2 text-sm font-semibold text-white">
          {label("retry")}
        </button>
      </section>
    );
  }
  if (!invoice) return null;
  const statusLabel = invoiceStatusLabel(invoice.statusKey, i18n.resolvedLanguage || i18n.language);
  const description = (value) => `${value || ""}`
    .replace(/Note:/gi, `${label("note")}:`)
    .replace(/Add-on:/gi, `${label("addOn")}:`);

  return (
    <div className="mx-auto w-full max-w-[1000px] text-[#2d241e]">
      <Link to="/client-dashboard/invoices" className="mb-5 inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#6f6158] transition hover:text-[#cf6e38]">
        <FiArrowLeft />{label("back")}
      </Link>
      <article className="overflow-hidden rounded-[20px] border border-[#eadcd2] bg-white shadow-[0_8px_28px_rgba(55,31,13,0.05)]">
      <div className="h-1 w-full bg-gradient-to-r from-[#cf6e38] via-[#df763c] to-[#f4ad7c]" />
      <div className="px-5 py-7 sm:px-10 sm:py-9">
      <header className="grid gap-6 border-b border-[#efe4db] pb-7 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <div className="relative h-14 w-44 overflow-hidden">
            <img
              src="/home/logo (2).png"
              alt="Go Catering"
              className="absolute -left-6 -top-12 h-40 w-48 max-w-none object-contain"
            />
          </div>
          <span className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getInvoiceStatusClasses(invoice.status)}`}>
            {statusLabel}
          </span>
        </div>
        <div className="min-w-0 sm:text-right">
          <h1 className="text-[24px] font-bold leading-tight text-[#2d241e]">{label("title")}</h1>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex gap-6 sm:justify-end">
              <dt className="font-bold text-[#1f1711]">
                {/^(nb|no|nn)/i.test(i18n.resolvedLanguage || i18n.language || "") ? "Fakturanr." : "Invoice no."}
              </dt>
              <dd className="font-bold tabular-nums text-[#cf6e38]">
                {invoice.invoiceNumber || (id ? `INV-${id}` : label("notProvided"))}
              </dd>
            </div>
            <div className="flex gap-6 sm:justify-end"><dt className="font-bold text-[#1f1711]">{label("issued")}</dt><dd className="font-medium tabular-nums text-[#3f342d]">{invoice.issuedOn || label("notProvided")}</dd></div>
            <div className="flex gap-6 sm:justify-end"><dt className="font-bold text-[#1f1711]">{label("due")}</dt><dd className="font-medium tabular-nums text-[#3f342d]">{invoice.dueOn || label("notProvided")}</dd></div>
          </dl>
        </div>
      </header>

      <div className="grid gap-6 border-b border-[#efe4db] py-6 sm:grid-cols-2">
        <section className="min-w-0">
          <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-[#1f1711]">{label("customer")}</h2>
          <p className="mt-2 break-words text-[15px] font-bold text-[#2d241e]">{invoice.customer.name || label("notProvided")}</p>
          {invoice.customer.email ? <p className="mt-1 break-all text-sm leading-6 text-[#6f6158]">{invoice.customer.email}</p> : null}
          {invoice.customer.phone ? <p className="text-sm leading-6 text-[#6f6158]">{invoice.customer.phone}</p> : null}
        </section>
        <section className="min-w-0">
          <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-[#1f1711]">{label("vendor")}</h2>
          <p className="mt-2 break-words text-[15px] font-bold text-[#2d241e]">{invoice.vendor.name || label("notProvided")}</p>
          <p className="mt-1 break-words text-sm leading-6 text-[#6f6158]">{invoice.order.eventName || label("notProvided")}</p>
        </section>
      </div>

      <section className="min-w-0 py-6">
        {invoice.amountMismatch ? (
          <p role="status" className="mb-4 rounded-xl border-l-4 border-[#cf6e38] bg-[#fff6ed] px-4 py-3 text-sm leading-6 text-[#803d19]">{label("amountMismatch")}</p>
        ) : null}
        <h2 className="mb-4 text-[16px] font-bold text-[#2d241e]">{label("items")}</h2>
        {invoice.lineItems.length ? (
          <>
          <div className="hidden overflow-x-auto rounded-[12px] border border-[#efe4db] sm:block">
            <table className="w-full min-w-[520px] text-sm">
              <colgroup><col className="w-[45%]" /><col className="w-[15%]" /><col className="w-[20%]" /><col className="w-[20%]" /></colgroup>
              <thead className="border-b border-[#efe4db] bg-[#faf6f2] text-left text-[#1f1711]">
                <tr>
                  <th className="py-3 pl-4 pr-4 font-bold">{label("item")}</th>
                  <th className="px-3 py-3 text-center font-bold">{label("quantity")}</th>
                  <th className="px-3 py-3 text-right font-bold">{label("unitPrice")}</th>
                  <th className="py-3 pl-3 pr-4 text-right font-bold">{label("amount")}</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lineItems.map((item) => (
                  <tr key={item.id} className="border-b border-[#f3eae2] align-top last:border-b-0 transition hover:bg-[#fffcfa]">
                    <td className="py-4 pl-4 pr-4">
                      <p className="font-bold text-[#1f1711]">{item.label || label("item")}</p>
                      {item.description ? <FormattedItemDescription text={description(item.description)} /> : null}
                    </td>
                    <td className="px-3 py-4 text-center"><span className="inline-flex min-w-8 justify-center rounded-md bg-[#f7f2ed] px-2 py-0.5 font-semibold text-[#4a3e36]">{item.quantity}</span></td>
                    <td className="px-3 py-4 text-right whitespace-nowrap tabular-nums text-[#5a4d45]">{item.unitPrice}</td>
                    <td className="py-4 pl-3 pr-4 text-right whitespace-nowrap font-bold tabular-nums text-[#2d241e]">{item.totalPrice}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="divide-y divide-[#efe4db] border-y border-[#efe4db] sm:hidden">
            {invoice.lineItems.map((item) => (
              <article key={item.id} className="py-4">
                <h3 className="break-words text-[15px] font-bold leading-6 text-[#1f1711]">{item.label || label("item")}</h3>
                {item.description ? <FormattedItemDescription text={description(item.description)} /> : null}
                <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                  <div><dt className="text-xs font-bold text-[#1f1711]">{label("quantity")}</dt><dd className="mt-1 font-medium text-[#3f342d]">{item.quantity}</dd></div>
                  <div><dt className="text-xs font-bold text-[#1f1711]">{label("unitPrice")}</dt><dd className="mt-1 break-words tabular-nums text-[#5a4d45]">{item.unitPrice}</dd></div>
                  <div className="text-right"><dt className="text-xs font-bold text-[#1f1711]">{label("amount")}</dt><dd className="mt-1 break-words font-bold tabular-nums text-[#2d241e]">{item.totalPrice}</dd></div>
                </dl>
              </article>
            ))}
          </div>
          </>
        ) : <p className="py-4 text-sm text-[#74675f]">{label("noItems")}</p>}
        <dl className="ml-auto mt-5 w-full max-w-[300px] space-y-2.5 rounded-[14px] border border-[#f0e2d6] bg-[#fffaf6] p-4 text-sm">
          <div className="flex justify-between gap-4"><dt className="font-bold text-[#1f1711]">{label("deliveryFee")}</dt><dd className="font-medium tabular-nums text-[#3f342d]">{invoice.deliveryFee}</dd></div>
          <div className="flex justify-between gap-4"><dt className="font-bold text-[#1f1711]">{label("tip")}</dt><dd className="font-medium tabular-nums text-[#3f342d]">{invoice.tipAmount}</dd></div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-[#ebd9cc] pt-3"><dt className="font-bold text-[#1f1711]">{/^(nb|no|nn)/i.test(i18n.resolvedLanguage || i18n.language || "") ? "Totalt (inkl. MVA)" : "Total (incl. VAT)"}</dt><dd className="text-[22px] font-extrabold tabular-nums text-[#cf6e38]">{invoice.totalAmount}</dd></div>
        </dl>
      </section>

      <section className="border-t border-[#efe4db] pt-6">
        <h2 className="text-[16px] font-bold text-[#1f1711]">{label("delivery")}</h2>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-[12px] border border-[#efe4db] bg-[#faf7f4] px-4 py-3">
            <dt className="text-[12px] font-bold text-[#1f1711]">{label("date")}</dt>
            <dd className="mt-1 text-[14px] font-medium text-[#2d241e]">{invoice.order.eventDate || label("notProvided")}</dd>
          </div>
          <div className="rounded-[12px] border border-[#efe4db] bg-[#faf7f4] px-4 py-3">
            <dt className="text-[12px] font-bold text-[#1f1711]">{label("guests")}</dt>
            <dd className="mt-1 text-[14px] font-medium text-[#2d241e]">{invoice.order.personCount || label("notProvided")}</dd>
          </div>
          <div className="rounded-[12px] border border-[#efe4db] bg-[#faf7f4] px-4 py-3">
            <dt className="text-[12px] font-bold text-[#1f1711]">{label("street")}</dt>
            <dd className="mt-1 break-words text-[14px] font-medium text-[#2d241e]">{invoice.order.deliveryStreet || invoice.order.deliveryAddressStr || label("notProvided")}</dd>
          </div>
          <div className="rounded-[12px] border border-[#efe4db] bg-[#faf7f4] px-4 py-3">
            <dt className="text-[12px] font-bold text-[#1f1711]">{label("postalCode")}</dt>
            <dd className="mt-1 text-[14px] font-medium text-[#2d241e]">{invoice.order.deliveryPostalCode || label("notProvided")}</dd>
          </div>
          <div className="rounded-[12px] border border-[#efe4db] bg-[#faf7f4] px-4 py-3">
            <dt className="text-[12px] font-bold text-[#1f1711]">{label("city")}</dt>
            <dd className="mt-1 break-words text-[14px] font-medium text-[#2d241e]">{invoice.order.deliveryCity || label("notProvided")}</dd>
          </div>
          {invoice.order.deliverySuite ? (
            <div className="rounded-[12px] border border-[#efe4db] bg-[#faf7f4] px-4 py-3">
              <dt className="text-[12px] font-bold text-[#1f1711]">{label("suite")}</dt>
              <dd className="mt-1 break-words text-[14px] font-medium text-[#2d241e]">{invoice.order.deliverySuite}</dd>
            </div>
          ) : null}
        </dl>
        {invoice.note ? <p className="mt-4 whitespace-pre-line text-sm leading-6 text-[#2d241e]"><span className="font-bold text-[#1f1711]">{label("note")}: </span>{invoice.note}</p> : null}
      </section>
      </div>
      </article>
    </div>
  );
}
