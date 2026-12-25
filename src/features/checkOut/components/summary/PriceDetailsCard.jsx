import { useOfferText } from "../../../offers/offerText";
import { FiTruck } from "react-icons/fi";
import { formatCurrency } from "./checkoutSummaryUtils";
import { useTranslation } from "react-i18next";

export default function PriceDetailsCard({
  subtotal,
  deliveryFee,
  salesTax,
  pricesIncludeVat = true,
  addOnsTotal,
  tipValue,
  discountAmount,
  serviceFee,
  minimumOrderShortfall,
}) {
  const { t, i18n } = useTranslation();
  const offerText = useOfferText();
  const isNo = /^(nb|no|nn)/i.test(i18n.resolvedLanguage || i18n.language || "");
  const numericSubtotal = Number(subtotal || 0);
  const numericTax = Number(salesTax || 0);
  const showNetBreakdown =
    pricesIncludeVat && numericTax > 0 && numericSubtotal >= numericTax;
  const displaySubtotal = showNetBreakdown
    ? Math.max(0, numericSubtotal - numericTax)
    : numericSubtotal;

  return (
    <div className="mt-3 border-t border-[#eee7e0] pt-3">
      <div className="flex items-center gap-2 text-[#2c2c2c]">
        <FiTruck className="text-[15px] text-[#d46331]" />
        <p className="text-[14px] font-semibold">{t("checkout.priceDetails")}</p>
      </div>

      <div className="mt-2 space-y-1.5 text-[12px] text-[#2c2c2c]">
        <div className="flex items-center justify-between gap-3">
          <span>
            {showNetBreakdown
              ? isNo
                ? "Delsum (eks. MVA)"
                : "Subtotal (excl. VAT)"
              : t("checkout.subtotal")}
          </span>
          <span className="font-semibold">{formatCurrency(displaySubtotal)}</span>
        </div>
        {showNetBreakdown ? (
          <div className="flex items-center justify-between gap-3">
            <span>{isNo ? "MVA (15%)" : "VAT (15%)"}</span>
            <span className="font-semibold">{formatCurrency(numericTax)}</span>
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-3">
          <span>{t("checkout.deliveryFee")}</span>
          <span className="font-semibold">{formatCurrency(deliveryFee)}</span>
        </div>
        {addOnsTotal > 0 ? (
          <div className="flex items-center justify-between gap-3">
            <span>{t("checkout.addOns")}</span>
            <span className="font-semibold">{formatCurrency(addOnsTotal)}</span>
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-3">
          <span>{t("checkout.tip")}</span>
          <span className="font-semibold">{formatCurrency(tipValue)}</span>
        </div>
        {serviceFee > 0 ? (
          <div className="flex items-center justify-between gap-3">
            <span>
              {Number(minimumOrderShortfall) > 0
                ? offerText(
                    "Minimum order supplement",
                    "Tillegg for minstebestilling"
                  )
                : t("checkout.serviceFee")}
            </span>
            <span className="font-semibold">{formatCurrency(serviceFee)}</span>
          </div>
        ) : null}
        {discountAmount > 0 ? (
          <div className="flex items-center justify-between gap-3 rounded-md bg-[#eefaf2] px-2 py-1 text-[#1c7a42]">
            <span className="font-semibold">{isNo ? "Tilbudsrabatt" : t("checkout.discount")}</span>
            <span className="font-bold tabular-nums">
              −{formatCurrency(discountAmount)}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
