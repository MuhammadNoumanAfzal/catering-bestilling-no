import {modificationRetryKey} from '../api/modificationSubmission.js';
import {notifyOrderChanged} from "../api/modificationPricing.js";
import { useEffect, useMemo, useRef, useState } from "react";
import Swal from "sweetalert2";
import i18n from "../../../i18n";
import { showAuthErrorAlert, showSuccessToast } from "../../../utils/alerts";
import { withBaseOptions } from "../../../utils/alerts";
import {
  approveVendorOrderAdjustment,
  fetchOrderModificationDetails,
  rejectVendorOrderAdjustment,
  submitOrderModification,
} from "../api/orderModificationService";
import {
  readPlacedOrderDraft,
  savePlacedOrderDraftDirectUpdate,
  savePlacedOrderDraftModificationRequest,
} from "../services";
import { formatOrderPreview } from "../utils/orderPreview";
import { currentOrderPreview } from "../utils/currentOrderPreview.js";
import { formatCurrency } from "../../checkOut/components/summary/checkoutSummaryUtils";

export function useOrderConfirmedPage() {
  const adjustmentAttempts=useRef(new Map());
  const [isModifyModalOpen, setIsModifyModalOpen] = useState(false);
  const [modifyInitialValue, setModifyInitialValue] = useState(null);
  const [modifyError, setModifyError] = useState("");
  const [isModifyLoading, setIsModifyLoading] = useState(false);
  const [isModifySaving, setIsModifySaving] = useState(false);
  const [orderWorkflow, setOrderWorkflow] = useState(null);
  const [isWorkflowLoading, setIsWorkflowLoading] = useState(false);
  const [isResolvingVendorAdjustment, setIsResolvingVendorAdjustment] = useState(false);
  const [placedOrderDraft, setPlacedOrderDraft] = useState(() =>
    readPlacedOrderDraft(),
  );

  const orderPreview = useMemo(() => {
    const base = formatOrderPreview(placedOrderDraft);
    const count = placedOrderDraft?.placedOrders?.length;
    const preview = currentOrderPreview(base, orderWorkflow, count);
    const total = orderWorkflow?.pricing?.grandTotal ?? orderWorkflow?.finalPrice;
    return total != null && count === 1
      ? { ...preview, amountDue: formatCurrency(total) }
      : preview;
  }, [placedOrderDraft, orderWorkflow]);
  const primaryOrderId = orderPreview.orderIds[0] || "#23459";
  const rawPrimaryOrderId = placedOrderDraft?.placedOrders?.[0]?.orderId || "";

  useEffect(() => {
    let isMounted = true;

    async function loadOrderWorkflow(quiet = false) {
      if (isModifyModalOpen) return;
      if (!rawPrimaryOrderId) {
        setOrderWorkflow(null);
        return;
      }

      if (!quiet) setIsWorkflowLoading(true);

      try {
        const details = await fetchOrderModificationDetails(rawPrimaryOrderId);

        if (!isMounted) {
          return;
        }

        setOrderWorkflow(details);
      } catch {
        if (isMounted) {
          setOrderWorkflow(null);
        }
      } finally {
        if (isMounted) {
          if (!quiet) setIsWorkflowLoading(false);
        }
      }
    }

    loadOrderWorkflow();
    const workflowTimer = window.setInterval(() => { if (document.visibilityState === "visible") void loadOrderWorkflow(true); }, 5000);
    return () => {
      isMounted = false;
      window.clearInterval(workflowTimer);
    };
  }, [rawPrimaryOrderId, isModifyModalOpen]);

  useEffect(() => {
    let isMounted = true;

    async function loadModifyDetails() {
      if (!isModifyModalOpen) {
        return;
      }

      setModifyError("");
      setModifyInitialValue(formatOrderPreview(placedOrderDraft));

      if (!rawPrimaryOrderId) {
        return;
      }

      setIsModifyLoading(true);

      try {
        const nextValue = await fetchOrderModificationDetails(rawPrimaryOrderId);

        if (!isMounted) {
          return;
        }

        if (!nextValue.canModify) {
          setModifyError(nextValue.modificationIneligibilityReason || i18n.t("modifyOrder.noLongerModifiable"));
        }

        setModifyInitialValue(nextValue);
        setOrderWorkflow(nextValue);
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setModifyError(
          error instanceof Error
            ? error.message
            : i18n.t("modifyOrder.loadFailed"),
        );
      } finally {
        if (isMounted) {
          setIsModifyLoading(false);
        }
      }
    }

    loadModifyDetails();

    return () => {
      isMounted = false;
    };
  }, [isModifyModalOpen, placedOrderDraft, rawPrimaryOrderId]);

  const handleModifySave = async (nextValues) => {
    if (!placedOrderDraft) {
      setIsModifyModalOpen(false);
      return;
    }

    if (!rawPrimaryOrderId) {
      await showAuthErrorAlert(
        i18n.t("modifyOrder.invalidIdMessage"),
        i18n.t("modifyOrder.failedTitle"),
      );
      return;
    }

    setIsModifySaving(true);
    setModifyError("");

    try {
      const result = await submitOrderModification({
        orderId: rawPrimaryOrderId,
        status: modifyInitialValue?.status || orderWorkflow?.status || "",
        ...nextValues,
      });

      const nextPlacedOrderDraft =
        result.mode === "direct-update"
          ? await savePlacedOrderDraftDirectUpdate(placedOrderDraft, {
              ...nextValues,
              orderStatus: result.order?.status || modifyInitialValue?.status || "",
            })
          : await savePlacedOrderDraftModificationRequest(
              placedOrderDraft,
              result.request,
            );

      setPlacedOrderDraft(nextPlacedOrderDraft);
      setOrderWorkflow((current) => {
        if (!current) {
          return current;
        }

        if (result.mode === "direct-update") {
          return {
            ...current,
            status: result.order?.status || current.status,
            pricing:result.order?.pricing || current.pricing,
            finalPrice:result.order?.finalPrice ?? current.finalPrice,
            currentTotal:result.order?.pricing?.grandTotal ?? result.order?.finalPrice ?? current.currentTotal,
            invoiceRevision:result.order?.invoiceRevision ?? current.invoiceRevision,
            canModify:result.order?.canModify === true,
            modificationCutoff:result.order?.modificationCutoff || null,
            modificationIneligibilityReason:result.order?.modificationIneligibilityReason || "",
            address: nextValues.address,
            addressLine2: nextValues.addressLine2,
            city: nextValues.city,
            postalCode: nextValues.postalCode,
            date: nextValues.date,
            time: nextValues.time,
            personCount: nextValues.personCount,
            additionalDetails: nextValues.additionalDetails,
            pendingModificationRequest: null,
          };
        }

        return {
          ...current,
          pendingModificationRequest: result.request,
          latestModificationRequest: result.request,
        };
      });
      if (rawPrimaryOrderId) notifyOrderChanged(rawPrimaryOrderId);
      await showSuccessToast(result.message);
      setIsModifyModalOpen(false);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : i18n.t("modifyOrder.saveFailed");
      setModifyError(message);
    } finally {
      setIsModifySaving(false);
    }
  };

  const handleApproveVendorAdjustment = async () => {
    const pendingVendorAdjustment = orderWorkflow?.pendingVendorAdjustment;

    if (!pendingVendorAdjustment?.id || !placedOrderDraft) {
      return;
    }

    setIsResolvingVendorAdjustment(true);

    try {
      const result = await approveVendorOrderAdjustment({
        adjustmentId: pendingVendorAdjustment.id,expectedInvoiceRevision:orderWorkflow.invoiceRevision,idempotencyKey:modificationRetryKey(adjustmentAttempts.current,{action:'approve',adjustmentId:pendingVendorAdjustment.id,revision:orderWorkflow.invoiceRevision}),
        note: i18n.t("orderConfirmed.customerApprovedNote"),
      });

      const refreshedWorkflow=await fetchOrderModificationDetails(rawPrimaryOrderId).catch(()=>null);
      if(refreshedWorkflow)setOrderWorkflow(refreshedWorkflow);
      if (rawPrimaryOrderId) notifyOrderChanged(rawPrimaryOrderId);
      await showSuccessToast(refreshedWorkflow?result.message:i18n.t("orderConfirmed.decisionSavedRefreshNeeded",{defaultValue:"Decision saved. Refresh the order to load the latest details."}));
    } catch (error) {
      await showAuthErrorAlert(
        error instanceof Error
          ? error.message
          : i18n.t("orderConfirmed.approveFailedMessage"),
        i18n.t("orderConfirmed.approveFailedTitle"),
      );
    } finally {
      setIsResolvingVendorAdjustment(false);
    }
  };

  const handleRejectVendorAdjustment = async () => {
    const pendingVendorAdjustment = orderWorkflow?.pendingVendorAdjustment;

    if (!pendingVendorAdjustment?.id) {
      return;
    }

    const response = await Swal.fire(
      withBaseOptions({
        title: i18n.t("alerts.rejectAdjustmentTitle"),
        text: i18n.t("alerts.rejectAdjustmentText"),
        input: "textarea",
        inputPlaceholder: i18n.t("alerts.rejectionPlaceholder"),
        inputAttributes: {
          "aria-label": i18n.t("alerts.rejectionReasonLabel"),
        },
        showCancelButton: true,
        confirmButtonText: i18n.t("alerts.rejectAdjustmentConfirm"),
        cancelButtonText: i18n.t("alerts.cancel"),
        cancelButtonColor: "#d7cec6",
        inputValidator: (value) => {
          if (!`${value ?? ""}`.trim()) {
            return i18n.t("alerts.rejectionReasonRequired");
          }

          return undefined;
        },
      }),
    );

    if (!response.isConfirmed) {
      return;
    }

    setIsResolvingVendorAdjustment(true);

    try {
      const result = await rejectVendorOrderAdjustment({
        adjustmentId: pendingVendorAdjustment.id,expectedInvoiceRevision:orderWorkflow.invoiceRevision,idempotencyKey:modificationRetryKey(adjustmentAttempts.current,{action:'reject',adjustmentId:pendingVendorAdjustment.id,revision:orderWorkflow.invoiceRevision,reason:String(response.value??'').trim()}),
        reason: `${response.value ?? ""}`.trim(),
      });

      setOrderWorkflow((current) =>
        current
          ? {
              ...current,
              status: result.order?.status || current.status,
              canceledAt: result.order?.canceledAt || current.canceledAt,
              cancellationReason:
                result.order?.cancellationReason || current.cancellationReason,
              pendingVendorAdjustment: null,
              latestVendorAdjustment: {
                ...(pendingVendorAdjustment || {}),
                status: result.adjustment?.status || "REJECTED",
                customerResponse:
                  result.adjustment?.customerResponse || `${response.value ?? ""}`.trim(),
                resolvedOn: result.adjustment?.resolvedOn || new Date().toISOString(),
              },
            }
          : current,
      );
      if (rawPrimaryOrderId) notifyOrderChanged(rawPrimaryOrderId);
      await showSuccessToast(result.message);
    } catch (error) {
      await showAuthErrorAlert(
        error instanceof Error
          ? error.message
          : i18n.t("orderConfirmed.rejectFailedMessage"),
        i18n.t("orderConfirmed.rejectFailedTitle"),
      );
    } finally {
      setIsResolvingVendorAdjustment(false);
    }
  };

  return {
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
  };
}
