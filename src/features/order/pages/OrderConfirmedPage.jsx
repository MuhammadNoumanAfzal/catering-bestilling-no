import {confirmationPaymentView} from '../utils/confirmationPaymentView.js';
import ModificationSettlementNotice from '../components/ModificationSettlementNotice.jsx';
import OrderPaymentSection from "../../payments/OrderPaymentSection.jsx";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ModifyOrderModal,
  OrderConfirmationActions,
  OrderConfirmationHero,
  OrderDetailsSummary,
  OrderStatusSummary,
} from "../components";
import { useOrderConfirmedPage } from "../hooks/useOrderConfirmedPage";
import "./OrderConfirmedPage.css";

export default function OrderConfirmedPage() {
  const { t } = useTranslation();
  const {
    handleApproveVendorAdjustment,
    handleModifySave,
    handleRejectVendorAdjustment,
    isResolvingVendorAdjustment,
    isModifyLoading,
    isModifyModalOpen,
    isModifySaving,
    isWorkflowLoading,
    modifyError,
    modifyInitialValue,
    orderPreview,
    orderWorkflow,
    placedOrderDraft,
    primaryOrderId,
    setIsModifyModalOpen,
  } = useOrderConfirmedPage();
  const modificationRequest = orderPreview.modificationRequest || null;
  const pendingModificationRequest =
    orderWorkflow?.pendingModificationRequest || modificationRequest || null;
  const pendingVendorAdjustment = orderWorkflow?.pendingVendorAdjustment || null;
  const latestVendorAdjustment = orderWorkflow?.latestVendorAdjustment || null;
  const normalizedModificationStatus = `${pendingModificationRequest?.status ?? ""}`
    .trim()
    .toUpperCase();
  const hasPendingModificationRequest = ["PENDING", "PENDING_VENDOR_APPROVAL"].includes(normalizedModificationStatus);
  const pendingVendorAdjustmentStatus =
    `${pendingVendorAdjustment?.status ?? ""}`.trim().toUpperCase();
  const hasPendingVendorAdjustment =
    pendingVendorAdjustmentStatus === "PENDING" ||
    pendingVendorAdjustmentStatus === "PENDING_CUSTOMER_APPROVAL";
  const {cancelled:cancelledOrder,awaiting:awaitingPayment,unverified:unverifiedPayment} = confirmationPaymentView(orderWorkflow,{loading:isWorkflowLoading,orderCount:placedOrderDraft?.placedOrders?.length || 0});
  const modifyButtonLabel = hasPendingModificationRequest
    ? t("orderConfirmed.requestPending")
    : t("orderConfirmed.modifyOrder");
  const modifyDisabled = hasPendingModificationRequest || hasPendingVendorAdjustment;

  return (
    <section className="order-confirmed min-h-dvh bg-[radial-gradient(ellipse_at_top_left,#f4dfcf_0%,#faf6f1_45%,#fffdf9_100%)] px-3 py-4 sm:px-6">
      <div className="mx-auto max-w-[680px]">
        <div className="rounded-[28px] border border-[#e7ddd3] bg-white shadow-[0_24px_60px_rgba(48,31,17,0.08)]">
          <div className="flex items-center justify-between border-b border-[#f0e5db] px-5 py-3">
            <Link to="/" className="inline-flex cursor-pointer">
              <img
                src="/home/logo (2).png"
                alt={t("orderConfirmed.logoAlt")}
                className="h-20 w-auto object-contain"
              />
            </Link>
            <Link to="/" className="text-[12px] font-semibold text-[#79685b] hover:text-[#cf6e38]">{t("orderConfirmed.backToHome")}</Link>
          </div>

          <div className="px-5 py-5 text-center sm:px-6">
            <OrderConfirmationHero cancelledOrder={cancelledOrder} awaitingPayment={awaitingPayment} unverifiedPayment={unverifiedPayment} />
            {(placedOrderDraft?.placedOrders || []).map(order => <div key={order.orderId}><p className="mt-4 text-sm font-semibold">{order.vendorName}</p><OrderPaymentSection orderId={order.orderId} /></div>)}
            <ModificationSettlementNotice orderId={orderWorkflow?.orderId} request={orderWorkflow?.pendingModificationRequest || orderWorkflow?.latestModificationRequest}/>
            <OrderStatusSummary
              primaryOrderId={primaryOrderId}
              invoiceNumber={orderPreview.invoiceNumber}
              cancelledOrder={cancelledOrder}
              awaitingPayment={awaitingPayment}
              unverifiedPayment={unverifiedPayment}
              invoiceStatus={orderPreview.invoiceStatus}
              modificationRequest={pendingModificationRequest}
              orderStatus={orderWorkflow?.status}
              pendingVendorAdjustment={pendingVendorAdjustment}
              latestVendorAdjustment={latestVendorAdjustment}
            />

            {hasPendingModificationRequest ? (
              <div className="mx-auto mt-4 max-w-2xl rounded-[16px] border border-[#f5d6c3] bg-[#fff7f1] px-4 py-3 text-left text-[14px] text-[#8a5a3a]">
                {t("orderConfirmed.changeRequestSent")}
              </div>
            ) : null}

            {hasPendingVendorAdjustment ? (
              <div className="mx-auto mt-4 max-w-2xl rounded-[18px] border border-[#f2d8cb] bg-[#fff8f3] px-4 py-4 text-left">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a48d79]">
                  {t("orderConfirmed.vendorAdjustmentPending")}
                </p>
                <p className="mt-2 text-[15px] font-semibold text-[#201b17]">
                  {t("orderConfirmed.vendorAdjustmentDescription")}
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[14px] border border-[#efe4da] bg-white p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a48d79]">
                      {t("orderConfirmed.proposedDate")}
                    </p>
                    <p className="mt-2 text-[14px] font-semibold text-[#201b17]">
                      {pendingVendorAdjustment.proposedEventDate || orderPreview.date || t("orderConfirmed.noChange")}
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-[#efe4da] bg-white p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a48d79]">
                      {t("orderConfirmed.proposedTime")}
                    </p>
                    <p className="mt-2 text-[14px] font-semibold text-[#201b17]">
                      {pendingVendorAdjustment.proposedDeliveryWindowStart || orderPreview.time || t("orderConfirmed.noChange")}
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-[#efe4da] bg-white p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a48d79]">
                      {t("orderConfirmed.proposedGuests")}
                    </p>
                    <p className="mt-2 text-[14px] font-semibold text-[#201b17]">
                      {pendingVendorAdjustment.proposedGuestCount || orderPreview.personCount}
                    </p>
                  </div>
                  <div className="rounded-[14px] border border-[#efe4da] bg-white p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a48d79]">
                      {t("orderConfirmed.proposedTotal")}
                    </p>
                    <p className="mt-2 text-[14px] font-semibold text-[#201b17]">
                      {pendingVendorAdjustment.newTotal != null
                        ? `${pendingVendorAdjustment.newTotal}`
                        : t("orderConfirmed.willBeRecalculated")}
                    </p>
                  </div>
                </div>

                {pendingVendorAdjustment.vendorNote ? (
                  <div className="mt-3 rounded-[14px] border border-[#efe4da] bg-white p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a48d79]">
                      {t("orderConfirmed.vendorNote")}
                    </p>
                    <p className="mt-2 text-[14px] font-semibold leading-6 text-[#201b17]">
                      {pendingVendorAdjustment.vendorNote}
                    </p>
                  </div>
                ) : null}

                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    disabled={isResolvingVendorAdjustment || isWorkflowLoading}
                    onClick={handleApproveVendorAdjustment}
                    className={`inline-flex items-center justify-center rounded-[10px] px-5 py-3 text-[15px] font-semibold text-white transition ${
                      isResolvingVendorAdjustment || isWorkflowLoading
                        ? "cursor-not-allowed bg-[#d7c5b9]"
                        : "cursor-pointer bg-[#cf6e38] hover:bg-[#bb602d]"
                    }`}
                  >
                    {isResolvingVendorAdjustment ? t("orderConfirmed.updating") : t("orderConfirmed.acceptVendorChanges")}
                  </button>
                  <button
                    type="button"
                    disabled={isResolvingVendorAdjustment || isWorkflowLoading}
                    onClick={handleRejectVendorAdjustment}
                    className={`inline-flex items-center justify-center rounded-[10px] border px-5 py-3 text-[15px] font-semibold transition ${
                      isResolvingVendorAdjustment || isWorkflowLoading
                        ? "cursor-not-allowed border-[#e2d8cf] bg-[#f6f1eb] text-[#9b8f84]"
                        : "cursor-pointer border-[#d9cec3] bg-white text-[#2b2622] hover:border-[#cf6e38] hover:text-[#cf6e38]"
                    }`}
                  >
                    {t("orderConfirmed.rejectVendorChanges")}
                  </button>
                </div>
              </div>
            ) : null}

            {placedOrderDraft ? (
              <OrderDetailsSummary orderPreview={orderPreview} />
            ) : null}

            <OrderConfirmationActions
              canModify={Boolean(placedOrderDraft)}
              orderId={placedOrderDraft?.placedOrders?.[0]?.orderId || primaryOrderId}
              modifyButtonLabel={modifyButtonLabel}
              modifyDisabled={modifyDisabled}
              onModify={() => setIsModifyModalOpen(true)}
            />
          </div>
        </div>
      </div>

      {isModifyModalOpen ? (
        <ModifyOrderModal
          error={modifyError}
          initialValue={modifyInitialValue || orderPreview}
          isLoading={isModifyLoading}
          isSaving={isModifySaving}
          pricingPreviewCarts={placedOrderDraft?.carts || []}
          onCancel={() => setIsModifyModalOpen(false)}
          onSave={handleModifySave}
        />
      ) : null}
    </section>
  );
}
