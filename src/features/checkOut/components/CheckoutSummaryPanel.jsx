import VendorSummaryCard from "./summary/VendorSummaryCard";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  formatCurrency,
  getCheckoutTotals,
} from "./summary/checkoutSummaryUtils";

export default function CheckoutSummaryPanel({
  carts,
  buttonLabel = "Place Order",
  buttonHelpText = "",
  isSubmitting = false,
  isLoadingPricing = false,
  onTipChange,
  onRemoveItem,
  onAddOnQuantityChange,
  onStandaloneItemChange,
  onPlaceOrder,
  missingDetails = [],
  onMissingDetail,
}) {
  const { t } = useTranslation();
  const totals = getCheckoutTotals(carts);
  const grandTotal = totals.grandTotal;
  const includedVat = totals.salesTax;

  return (
    <aside className="order-summary-typography min-w-0 bg-[#fcfaf7] lg:border-l lg:border-[#eee7e0]">
      <div className="sticky top-4 p-3 sm:p-4">
        <div className="rounded-[18px] bg-white p-3 shadow-[0_12px_28px_rgba(31,21,13,0.06)]">
          <div className="mb-3 rounded-[14px] bg-[#cf6e38] px-3 py-2.5 text-white">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/80">
              {t("checkout.summary")}
            </p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="text-[14px] font-semibold text-white">
                {t("checkout.currentTotal")}
              </span>
              <span className="shrink-0 whitespace-nowrap text-[25px] font-bold leading-none text-white tabular-nums">
                {formatCurrency(grandTotal)}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {carts.map((cart) => (
              <VendorSummaryCard
                key={cart.vendor.slug}
                cart={cart}
                onTipChange={onTipChange}
                onRemoveItem={onRemoveItem}
                onAddOnQuantityChange={onAddOnQuantityChange}
                onStandaloneItemChange={onStandaloneItemChange}
              />
            ))}
          </div>
          <div className="mt-4 rounded-[14px] border border-[#f1d5c2] bg-[#fff7f1] px-4 py-3.5 text-[#14100d]">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#c45f2b]">
                  {t("checkout.totalToPay")}
                </p>
                <p className="mt-1 text-[12px] font-medium text-[#3a3029]">
                  {t("checkout.vatIncluded", { defaultValue: "VAT included" })}:{" "}
                  <span className="font-semibold tabular-nums text-[#14100d]">
                    {formatCurrency(includedVat)}
                  </span>
                </p>
              </div>

              <div className="shrink-0 text-right">
                <span className="summary-grand-total block whitespace-nowrap text-[24px] font-extrabold leading-none tracking-[-0.02em] tabular-nums text-[#14100d]">
                  {formatCurrency(grandTotal)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-3 border-t border-[#eee7e0] pt-3">
            <p className="text-[11px] leading-4 text-[#8b8580]">
              {t("checkout.agreePrefix")}{" "}
              <Link
                to="/terms-and-conditions"
                className="font-semibold text-[#c85f33]"
              >
                {t("footer.terms")}
              </Link>{" "}
              {t("checkout.and")}{" "}
              <Link
                to="/privacy-policy"
                className="font-semibold text-[#c85f33]"
              >
                {t("footer.privacy")}
              </Link>{" "}
              {t("checkout.agreeSuffix")}
            </p>
            {missingDetails.length > 0 ? (
              <div className="mt-3 space-y-2" aria-live="polite">
                {missingDetails.map(({ field, message }) => (
                  <button key={field} type="button" onClick={() => onMissingDetail(field)}
                    className="w-full rounded-[8px] bg-[#cf6e38] px-3 py-2.5 text-left text-[13px] font-semibold leading-5 text-white transition hover:bg-[#bb602d]">
                    {t(`orderValidation.${message}`)}
                  </button>
                ))}
              </div>
            ) : <button
              type="button"
              onClick={onPlaceOrder}
              disabled={isSubmitting}
              className="mt-3 w-full rounded-[10px] bg-[#cf6e38] px-4 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#bb602d] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {buttonLabel}
            </button>}
            {buttonHelpText ? (
              <p className="mt-2 text-center text-[12px] text-[#8b8580]">
                {buttonHelpText}
              </p>
            ) : null}
            {isLoadingPricing ? (
              <p className="mt-2 text-center text-[12px] text-[#8b8580]">
                {t("checkout.updatingTotals")}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </aside>
  );
}
