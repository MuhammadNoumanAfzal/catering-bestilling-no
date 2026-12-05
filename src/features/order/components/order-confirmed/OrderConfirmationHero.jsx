import { FaCheck } from "react-icons/fa";
import {FiClock, FiX} from "react-icons/fi";
import { useTranslation } from "react-i18next";

export default function OrderConfirmationHero({ cancelledOrder, awaitingPayment, unverifiedPayment }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#edf7ef]">
        <div className="flex items-center justify-center text-[#27834a]">
          {cancelledOrder ? <FiX className="text-[22px] text-[#a64d34]"/> : awaitingPayment || unverifiedPayment ? <FiClock className="text-[22px] text-[#a87738]"/> : <FaCheck className="text-[22px]" />}
        </div>
      </div>

      <h1 className="mt-3 text-[24px] font-semibold leading-tight tracking-tight text-[#201b17] sm:text-[28px]">
        {cancelledOrder ? t('orderConfirmed.cancelled',{defaultValue:'Order cancelled'}) : awaitingPayment ? t('orderConfirmed.awaitingPayment',{defaultValue:'Awaiting payment'}) : unverifiedPayment ? t('orderConfirmed.checkingStatus',{defaultValue:'Checking order status'}) : t("orderConfirmed.placedSuccessfully")}
      </h1>
      <p className="mx-auto mt-2 max-w-lg text-[13px] leading-5 text-[#5f5a55]">
        {cancelledOrder ? t('orderConfirmed.cancelledDescription',{defaultValue:'This order has been cancelled.'}) : awaitingPayment ? t('orderConfirmed.completePayment',{defaultValue:'Complete checkout to secure your order.'}) : unverifiedPayment ? t('orderConfirmed.checkingStatusDescription',{defaultValue:'Please wait while we check your order.'}) : t("orderConfirmed.heroDescription")}
      </p>
    </>
  );
}
